import { describe, expect, it, vi } from "vitest";
import { interMrcReadAction, readInterMrc } from "./inter-mrc-read.js";

const admin={role:"admin"};
const config={account:"000987654",clientId:"fixture-id",clientSecret:"fixture-secret"};
const period={start:"2026-01-01",end:"2026-01-02"};

describe("consulta Inter da MRC",()=>{
  it("bloqueia ARCD, função sem permissão e perfil restrito antes de acessar o conector",async()=>{
    const settings=vi.fn();
    for(const context of [{companyId:"arcd",user:admin},{companyId:"mrc",user:{role:"rh"}},
      {companyId:"mrc",user:{role:"financeiro",obraId:"obra"}}]){
      expect(await interMrcReadAction({...context,settings})).toMatchObject({status:403});
    }
    expect(settings).not.toHaveBeenCalled();
  });

  it("consulta apenas quando identifica exatamente uma conta ativa",async()=>{
    const read=vi.fn().mockResolvedValue({balanceCents:120,rows:[]});
    const row={banco:"Banco Intermedium S/A",conta:"987654",ativa:true};
    const context={companyId:"mrc",user:admin,body:{...period,account:"outra"},settings:()=>config,read};
    for(const accounts of [[],[row,row],[{...row,ativa:false}]]){
      expect(await interMrcReadAction({...context,accounts})).toMatchObject({status:409});
    }
    expect(read).not.toHaveBeenCalled();
    const result=await interMrcReadAction({...context,accounts:[row]});
    expect(result).toMatchObject({status:200,ok:true,accountSuffix:"7654"});
    expect(result).not.toHaveProperty("clientSecret");
    expect(read).toHaveBeenCalledExactlyOnceWith(config,period);
  });

  it("usa somente o escopo de leitura e pagina sem expor identificadores pessoais",async()=>{
    const tx={dataTransacao:"2026-01-02",tipoOperacao:"D",valor:"2.01",titulo:"Pix",descricao:"Identificado 123.456.789-00"};
    const send=vi.fn(async (path,options)=>{
      if (path==="/oauth/v2/token") {
        expect(options.method).toBe("POST");
        expect(new URLSearchParams(options.body).get("scope")).toBe("extrato.read");
        return {access_token:"fixture-token"};
      }
      expect(options.method).toBeUndefined();
      expect(options.headers["x-conta-corrente"]).toBe(config.account);
      if (path==="/banking/v2/saldo") return {disponivel:"100.25"};
      const page=new URL(path,"https://example.test").searchParams.get("pagina");
      return {totalPaginas:2,transacoes:page==="0"?[tx]:[{...tx,tipoOperacao:"C",valor:"15.00"}]};
    });
    const result=await readInterMrc(config,period,send);
    expect(result.balanceCents).toBe(10025);
    expect(result.rows).toMatchObject([{amountCents:-201,description:"Identificado [documento omitido]"},{amountCents:1500}]);
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("recusa intervalo inválido antes de solicitar OAuth",async()=>{
    const send=vi.fn();
    await expect(readInterMrc(config,{start:"2026-01-01",end:"2026-02-28"},send)).rejects.toMatchObject({status:400});
    expect(send).not.toHaveBeenCalled();
  });

  it("entrega o atalho para o movimento pendente, sem expor a referência bancária",async()=>{
    const bankRow={date:period.start,amountCents:2500,title:"Pix",description:"Pagamento",bankId:"fixture-reference",endToEndId:"fixture-end",name:"Nome da contraparte"};
    const result=await interMrcReadAction({companyId:"mrc",user:admin,body:period,settings:()=>config,
      accounts:[{id:"inter",banco:"Inter",conta:"987654"}],
      transactions:[{id:"erp-row",fitid:"fixture-reference",contaBancariaId:"inter",data:period.start,valor:25,status:"pendente"}],
      read:vi.fn().mockResolvedValue({rows:[bankRow]})});
    expect(result.rows).toMatchObject([{date:period.start,amountCents:2500,title:"Pix",description:"Pagamento",
      link:{state:"linked",transactionId:"erp-row",accountId:"inter",status:"pendente"},
      comparison:{totalCandidates:1,candidates:[{id:"erp-row",amountCents:2500,sharedReference:"eference"}]}}]);
    expect(JSON.stringify(result)).not.toContain("fixture-reference");
    expect(JSON.stringify(result)).not.toContain("fixture-end");
  });
});
