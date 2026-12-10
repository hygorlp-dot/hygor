import { request } from "node:https";
import { createSecureContext } from "node:tls";
import { validBankDate, validInterStatementPeriod } from "../src/domains/conciliacao/import-preview.js";
import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { interMovementKey, interStatementLinks } from "./inter-mrc-sync.js";
import { dreBankPeriod } from "../src/domains/financeiro/dre-bank-position.js";

const bankHost = "https://cdpj.partners.bancointer.com.br";
const bankScope = "extrato.read";
const pageSize = 100;
const maxPages = 10;
const maxBytes = 2 * 1024 * 1024;
const digits = value => String(value || "").replace(/\D/g, "").replace(/^0+/, "");
const currency = value => {
  if (!["string","number"].includes(typeof value) || !/^-?\d+(\.\d{1,2})?$/.test(String(value))) return null;
  const amount = Math.round(Number(value) * 100);
  return Number.isSafeInteger(amount) ? amount : null;
};
const safeLabel = value => String(value || "")
  .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b|\b(?:\d{11}|\d{14})\b/g, "[documento omitido]").slice(0, 240);
const problem = (status, message) => Object.assign(new Error(message), { status });
const referenceEnding=value=>value?String(value).slice(-8):"";
const interToday = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Bahia"}).format(new Date());
export function interSyncPeriod(end = interToday()) {
  return {start:new Date(Date.parse(end) - 30 * 86400000).toISOString().slice(0,10),end};
}

export function interMrcSettings(env = process.env) {
  const {MRC_INTER_CLIENT_ID:clientId,MRC_INTER_CLIENT_SECRET:clientSecret,
    MRC_INTER_CERT_B64:certificate,MRC_INTER_KEY_B64:privateKey,MRC_INTER_ACCOUNT:account} = env;
  if (![clientId,clientSecret,certificate,privateKey,account].every(Boolean)) return null;
  if (!/^\d{5,12}$/.test(account)) throw problem(503,"A conta configurada do Inter é inválida.");
  let secureContext;
  try {
    secureContext = createSecureContext({ cert:Buffer.from(certificate,"base64"), key:Buffer.from(privateKey,"base64"), minVersion:"TLSv1.2" });
  } catch {
    throw problem(503,"Confira o certificado e a chave privada da integração Inter.");
  }
  return { clientId,clientSecret,account,secureContext };
}

const interAccounts=(accounts,config)=> (accounts||[]).filter(row=>row.ativa!==false&&row.tipo!=="caixa"&&
  digits(row.conta)===digits(config.account)&&/inter/i.test(row.banco||""));
export function interMrcAccount(accounts,config){
  const matches=interAccounts(accounts,config);
  return matches.length===1?matches[0]:null;
}

function interJson(path, {method="GET",headers={},body,secureContext,signal}) {
  return new Promise((resolve,reject) => {
    const req = request(new URL(path,bankHost), {method,headers,secureContext,signal}, res => {
      if (res.statusCode !== 200) {
        res.resume();
        const status = res.statusCode;
        reject(problem(status===429?429:502, status===429?"O Inter limitou as consultas. Tente novamente em instantes."
          : [400,401,403].includes(status)?"O Inter recusou a operação. Confira a conta, as credenciais e a permissão de extrato."
          :"O Inter retornou um erro ao consultar a conta."));
        return;
      }
      const chunks = [];
      let size = 0;
      res.on("data", chunk => {
        size += chunk.length;
        if (size > maxBytes) req.destroy(problem(502,"Resposta do Inter acima do limite."));
        else chunks.push(chunk);
      });
      res.on("error",reject);
      res.on("end", () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
        catch { reject(problem(502,"Resposta do Inter em formato inesperado.")); }
      });
    });
    req.on("error",reject);
    req.end(body);
  });
}

let tokenCache;
async function getToken(settings, send, signal) {
  const key = settings.clientId;
  if (send === interJson && tokenCache?.key === key && tokenCache.validUntil > Date.now()) return tokenCache.access;
  const body = new URLSearchParams({client_id:settings.clientId,client_secret:settings.clientSecret,grant_type:"client_credentials",scope:bankScope}).toString();
  const token = await send("/oauth/v2/token",{
    method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Content-Length":Buffer.byteLength(body)},
    body,secureContext:settings.secureContext,signal,
  });
  if (typeof token.access_token !== "string" || !token.access_token || /[\r\n]/.test(token.access_token)) {
    throw problem(502,"O Inter não retornou uma autorização de leitura válida.");
  }
  if (send === interJson && Number(token.expires_in)>30) {
    tokenCache={key,access:token.access_token,validUntil:Date.now()+(Number(token.expires_in)-30)*1000};
  }
  return token.access_token;
}

export async function readInterMrcBalance(config,{start,end},send=interJson){
  const signal=AbortSignal.timeout(10000);
  const token=await getToken(config,send,signal);
  const options={headers:{Authorization:`Bearer ${token}`,"x-conta-corrente":config.account},secureContext:config.secureContext,signal};
  const previousDay=new Date(Date.parse(start)-86400000).toISOString().slice(0,10);
  const balance=async date=>{
    const response=await send("/banking/v2/saldo?"+new URLSearchParams({dataSaldo:date}),options);
    const cents=currency(response.disponivel);
    if(cents===null)throw problem(502,"Saldo disponível do Inter em formato inesperado.");
    return cents;
  };
  const [opening,ending]=await Promise.all([balance(previousDay),balance(end)]);
  return {opening,ending};
}

// The daily review needs the bank's original identities to compare the
// sealed evidence. This response is kept in the server, never sent to the UI.
export async function readInterMrcReviewStatement(config,{start,end},send=interJson){
  if(!validInterStatementPeriod(start,end,interToday()))throw problem(400,"Período do extrato inválido.");
  const signal=AbortSignal.timeout(19000);
  const token=await getToken(config,send,signal);
  const options={headers:{Authorization:`Bearer ${token}`,"x-conta-corrente":config.account},secureContext:config.secureContext,signal};
  const rows=[];
  let total;
  for(let page=0;page<maxPages;page++){
    const query=new URLSearchParams({dataInicio:start,dataFim:end,pagina:String(page),tamanhoPagina:String(pageSize)});
    const result=await send("/banking/v2/extrato/completo?"+query,options);
    total??=result.totalElementos;
    if(!Number.isInteger(total)||total<0||result.totalElementos!==total||!Array.isArray(result.transacoes)||
      result.transacoes.length!==result.numeroDeElementos||typeof result.ultimaPagina!=="boolean"){
      throw problem(502,"O Inter não confirmou um extrato completo.");
    }
    rows.push(...result.transacoes);
    if(result.ultimaPagina&&rows.length===total)return rows;
    if(result.ultimaPagina||!result.transacoes.length||rows.length>=total)break;
  }
  throw problem(502,"O Inter não confirmou um extrato completo. Confira a paginação.");
}

export async function interMrcBalanceAction({companyId,user,accounts,body,settings=interMrcSettings,
  read=readInterMrcBalance,today=interToday}){
  if(companyId!=="mrc"||!["admin","financeiro"].includes(user?.role)||user.active===false||user.obraId||
    !podeAcessarAba(user,"dre_emp")||!podeAcessarAba(user,"conc"))return {status:403,position:null};
  const {accountId,year,month}=body||{};
  if(typeof accountId!=="string"||!accountId||!Number.isInteger(year)||year<2000||year>2100||
    !Number.isInteger(month)||month<0||month>11)return {status:400,position:null};
  const {start,end}=dreBankPeriod(year,month,today());
  if(start>end)return {status:200,position:null};
  try{
    const config=settings();
    const matches=config?interAccounts(accounts,config):[];
    if(matches.length!==1||String(matches[0].id)!==accountId)return {status:200,position:null};
    const {opening,ending}=await read(config,{start,end});
    return {status:200,position:{source:"inter",balanceKind:"available",accountId,start,end,opening,ending}};
  }catch{
    return {status:200,position:null,unavailable:true};
  }
}

function projectMovement(item) {
  const date = String(item?.dataTransacao || "").slice(0,10);
  const operation = String(item?.tipoOperacao || "").normalize("NFD").replace(/\p{Diacritic}/gu,"").toUpperCase();
  const amount = currency(item?.valor);
  if (!validBankDate(date) || amount === null || !["C","D","CREDITO","DEBITO"].includes(operation)) {
    throw problem(502,"O Inter retornou um movimento em formato inesperado.");
  }
  const debit = operation.startsWith("D");
  const details = item.detalhes || {};
  const id = value => /^[a-zA-Z0-9_-]{1,128}$/.test(String(value||"")) ? String(value) : "";
  const document = String((debit ? details.cpfCnpjRecebedor : details.cpfCnpjPagador) || "").replace(/[.\/-]/g,"");
  return { date, amountCents: (debit?-1:1)*Math.abs(amount), title:safeLabel(item.titulo || item.tipoTransacao),
    description:safeLabel(item.descricao), bankId:id(item.idTransacao), endToEndId:id(details.endToEndId),
    txid:id(details.txId), name:safeLabel(debit ? details.nomeRecebedor : details.nomePagador),
    companyDocument:/^\d{14}$/.test(document)?document:"" };
}

// shortcut: diagnóstico temporário do "Pagamento de Título" sem referência; remover após definir a chave.
// Registra só nomes de campos e o formato do idTransacao, nunca valores.
function missingReferenceShape(item) {
  const raw=item?.idTransacao;
  const idTransacao=raw==null?null:{tipo:typeof raw,tamanho:String(raw).length,
    foraDoPadrao:[...new Set(String(raw).replace(/[a-zA-Z0-9_-]/g,""))].slice(0,10).map(c=>c===" "?"espaço":c).join("")};
  return {tipoTransacao:safeLabel(item?.tipoTransacao),campos:Object.keys(item||{}).sort(),
    detalhes:Object.keys(item?.detalhes||{}).sort(),idTransacao};
}

export async function readInterMrc(settings, {start,end}, send = interJson, log = console.warn) {
  const today = interToday();
  if (!validInterStatementPeriod(start,end,today)) {
    throw problem(400,"Escolha um período de até 31 dias, até a data de hoje.");
  }
  const signal = AbortSignal.timeout(19000);
  const token = await getToken(settings,send,signal);
  const options = {headers:{Authorization:`Bearer ${token}`,"x-conta-corrente":settings.account},secureContext:settings.secureContext,signal};
  const fetchPage = page => send("/banking/v2/extrato/completo?"+new URLSearchParams({
    dataInicio:start,dataFim:end,pagina:String(page),tamanhoPagina:String(pageSize),
  }),options);
  const [balance,first] = await Promise.all([send("/banking/v2/saldo",options),fetchPage(0)]);
  const balanceCents = currency(balance.disponivel);
  const pages = first.totalPaginas;
  if (balanceCents === null || !Number.isInteger(pages) || pages < 0) throw problem(502,"Saldo ou extrato do Inter em formato inesperado.");
  if (pages > maxPages) throw problem(422,"O extrato tem muitos movimentos. Consulte um período menor.");
  const result = [first];
  for (let page=1;page<pages;page++) result.push(await fetchPage(page));
  if (result.some(page=>!Array.isArray(page.transacoes)||page.totalPaginas!==pages)) throw problem(502,"O extrato mudou durante a consulta. Tente novamente.");
  const items = result.flatMap(page=>page.transacoes);
  const rows = items.map(projectMovement);
  const shapes = new Set(items.filter((item,index)=>!rows[index].bankId&&!rows[index].endToEndId)
    .map(item=>JSON.stringify(missingReferenceShape(item))));
  if (shapes.size) log(`[inter-diagnostico] movimentos sem referência: [${[...shapes].slice(0,5).join(",")}]`);
  return { balanceCents,rows,queriedAt:new Date().toISOString() };
}

export async function interMrcReadAction({companyId,user,accounts,transactions,statements,body,forSync=false,forMatch=false,settings=interMrcSettings,read=readInterMrc}) {
  if (companyId!=="mrc" || !["admin","financeiro"].includes(user?.role) || user.obraId || !podeAcessarAba(user,"conc")) {
    return { status:403,error:"A consulta exige acesso à Conciliação da MRC sem restrição de obra." };
  }
  try {
    const config = settings();
    if (!config) throw problem(503,"A conexão com o Inter ainda não está configurada.");
    const matches = interAccounts(accounts,config);
    if (matches.length!==1) throw problem(409,"Confira o cadastro da conta do Inter na MRC.");
    const internal=forSync||forMatch;
    const period = forSync ? interSyncPeriod() : forMatch ? {start:body?.date,end:body?.date} : {start:body?.start,end:body?.end};
    const result = await read(config,period);
    const links=internal?null:interStatementLinks(result.rows,{accountId:matches[0].id,transactions,statements,comparison:true});
    const rows = internal ? result.rows : result.rows.map((row,index)=>{
      const {date,amountCents,title,description}=row;
      const {candidates=[],totalCandidates=0,...link}=links[index];
      return {date,amountCents,title,description,link,comparison:{
        name:safeLabel(row.name),reference:referenceEnding(row.endToEndId||row.bankId),movementKey:interMovementKey(row),
        totalCandidates,
        candidates:candidates.map(({transaction,statement,sharedReference})=>({
          id:transaction.id,date:transaction.data,amountCents:Math.round(Number(transaction.valor)*100),
          name:safeLabel(transaction.contraparteNome),description:safeLabel(transaction.descricaoOriginal||transaction.descricao),
          reference:referenceEnding(transaction.endToEndId||transaction.fitid),
          source:safeLabel(statement?.arquivo),status:transaction.status,sharedReference:referenceEnding(sharedReference),
        })),
      }};
    });
    return { status:200,ok:true,accountSuffix:config.account.slice(-4), ...result, rows,
      ...(internal ? {account:matches[0],period} : {}) };
  } catch (error) {
    return { status:error.status || 502,error:error.status?error.message:"Não foi possível consultar o Inter. Confira a conexão e tente novamente." };
  }
}
