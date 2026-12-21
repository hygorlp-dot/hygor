import { authorizeOperationalCommand } from "./command-role-policy.js";
import { ACCOUNTING_COMMAND_TYPES } from "../src/domains/financeiro/accounting-indicators.js";
import { BASELINE_COMMAND_TYPES } from "../src/domains/planejamento/approved-baseline.js";
import { DOSSIER_COMMAND_TYPES } from "../src/domains/licenciamento/dossier.js";
import { ENGINEERING_COMMAND_TYPES } from "../src/domains/projetos/commands.js";
import { FILE_COMMAND_TYPES } from "../src/domains/arquivos/commands.js";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { buildOperationalCommandAudit } from "./operational-command-audit.js";
import { checkPayrollCertificates, payrollCertificateBlocker } from "./payroll-certificate-check.js";
import { closedCompanyDreEntries } from "./financial-closing-read.js";
import { validateOperationalCommandScope, operationalIdempotencyKey } from "./operational-command-policy.js";
import { projectChangedSectionsPatch } from "./section-patch.js";
import { projectDataForUser } from "./data-projection.js";
import { reconcileImportedStatement } from "./reconciliation-after-import.js";
import { FINANCIAL_OPERATIONAL_COMMANDS, requiresFinancialOperationalPersistence } from "./operational-command-persistence.js";
import { DOMAIN_ROW, pickDomainFields, rowForOperationalCommand } from "./domain-row-routing.js";
import { verifyMovementFileProof } from "./reconciliation-document-files.js";
import { currentCompany } from "./company-context.js";

// Comando operacional (cadastros, RH, compras, financeiro, engenharia...):
// autoriza, valida o escopo, serializa pelo banco quando há conexão direta e,
// sem ela, aplica com tentativas limitadas sobre a fotografia mais nova.
// Saiu do api/data.js sem mudança de regra; devolve {status,json}.
const reply = (status, json) => ({ status, json });

export function createOperationalCommandRoute({
  db,
  secret,
  executarComandoOperacionalBloqueado,
  salvarComAuditoria,
  salvarFinanceiroComAuditoria,
  sincronizarComprasAlteradas,
  sincronizarSolicitacaoCompraAoVivo,
  sincronizarCotacaoAoVivo,
  sincronizarPedidoAoVivo,
  lerLinha,
  keyForDomain,
  linhaEfetivaParaEscrita,
  validarImportacaoAutomatica,
  indicePerfisMudou,
  atualizarIndicePerfisSeguro,
  excludedSections: OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS,
  hasTransactionalDb = () => !!process.env.POSTGRES_URL_NON_POOLING,
}) {
  return async ({ rawCommand, interResult = null, usuario, atual, updatedAt, rowVersions }) => {
  if([
    OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,
    OPERATIONAL_COMMAND.PROJECT_EXPENSE_DUE_DATE_SET,
    OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,
    OPERATIONAL_COMMAND.PURCHASE_PAYMENT_RECLASSIFIED,
    OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED,
    OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED,
  ].includes(rawCommand.type)){
    rawCommand.now=new Date().toISOString();
  }
  // Engineering durations always use server time, never a supplied browser clock.
  const command=(rawCommand.type===OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED||rawCommand.type===OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED||ACCOUNTING_COMMAND_TYPES.has(rawCommand.type)||BASELINE_COMMAND_TYPES.has(rawCommand.type)||ENGINEERING_COMMAND_TYPES.has(rawCommand.type)||FILE_COMMAND_TYPES.has(rawCommand.type)||DOSSIER_COMMAND_TYPES.has(rawCommand.type)||rawCommand.type===OPERATIONAL_COMMAND.CLOSING_SOURCE_CORRECTED||rawCommand.type===OPERATIONAL_COMMAND.ORDER_PAYMENT_ALLOCATED)?{...rawCommand,now:new Date().toISOString()}:rawCommand;
  if(command.type===OPERATIONAL_COMMAND.CLOSING_SOURCE_CORRECTED){command.actorId=usuario.id;command.actorName=usuario.nome;}
  const profile=atual?.usuarios?.find(item=>item.id===usuario.id)||usuario;
  const authz=authorizeOperationalCommand(command.type,usuario.role,profile);
  if(!authz.ok)return reply(authz.status,{error:authz.error});
  command.idempotencyKey=operationalIdempotencyKey(command);
  if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(command.idempotencyKey||"")))return reply(400,{error:"Chave idempotente operacional inválida."});
  const scope=validateOperationalCommandScope({user:usuario,data:atual,command});
  if(!scope.ok)return reply(scope.error.includes("vinculado")?400:403,{error:scope.error});

  if(command.type===OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED){
    command.now=new Date().toISOString();
    if(!verifyMovementFileProof({payload:command.payload,user:usuario,company:currentCompany(),secret})){
      return reply(400,{ok:false,error:'O arquivo precisa ser enviado para este movimento.'});
    }
  }
  const persistenciaFinanceira=requiresFinancialOperationalPersistence(
    command.type,FINANCIAL_OPERATIONAL_COMMANDS,
  );
  // A conexão direta permite serializar TODOS os comandos, não somente os
  // financeiros. Cadastro, RH, compras e engenharia deixam de concorrer
  // entre si pela linha global da empresa.
  if(hasTransactionalDb()){
    const outcome=await executarComandoOperacionalBloqueado({
      command,usuario,financial:persistenciaFinanceira,interSync:!!interResult,
      // FINANCIAL_OPERATIONAL_COMMANDS inclui também equipamentos cujo
      // sync é audit-only, mas que alteram a projeção gerencial do DRE.
      protectClosedDre:FINANCIAL_OPERATIONAL_COMMANDS.has(command.type),
      linha:{payload:atual,rowVersions},
    });
    if(outcome.kind==="error")return reply(outcome.status||409,{
      error:outcome.error,reason:outcome.error,
      ...(outcome.code?{code:outcome.code}:{}),
      ...(outcome.closedDreChanges?.length?{closedDreChanges:outcome.closedDreChanges}:{}),
      ...(outcome.conflict?{conflict:true,currentUpdatedAt:outcome.currentUpdatedAt}:{}),
    });
    // Project every record changed by the committed command, including
    // indirect request/quote changes when generating or cancelling orders.
    if(outcome.kind==="save"){
      await sincronizarComprasAlteradas(outcome.basePayload,outcome.data,usuario);
    }
    if(outcome.kind==="idempotent"&&!interResult){
      const payload=command.payload||{};
      const orderIds=new Set([payload.order?.id,payload.orderId,payload.pedidoId,
        payload.targetType==="pedido"?payload.targetId:null,
        ...Object.values(payload.orders||{}).map(entry=>entry?.orderId)].filter(Boolean));
      const orders=(outcome.data?.pedidos||[]).filter(order=>orderIds.has(order.id));
      const quoteIds=new Set([payload.quote?.id,payload.quoteId,...orders.map(order=>order.cotacaoId)].filter(Boolean));
      const quotes=(outcome.data?.cotacoes||[]).filter(quote=>quoteIds.has(quote.id));
      const requestIds=new Set([payload.request?.id,payload.requestId,
        ...orders.map(order=>order.solicitacaoId),...quotes.map(quote=>quote.solicitacaoId)].filter(Boolean));
      for(const requestId of requestIds){
        await sincronizarSolicitacaoCompraAoVivo({companyId:currentCompany(),requestId,mergedData:outcome.data,actor:usuario});
      }
      for(const quoteId of quoteIds){
        await sincronizarCotacaoAoVivo({companyId:currentCompany(),quoteId,mergedData:outcome.data,actor:usuario});
      }
      for(const orderId of orderIds){
        await sincronizarPedidoAoVivo({companyId:currentCompany(),orderId,mergedData:outcome.data,actor:usuario});
      }
    }
    return reply(200,{
      ok:true,idempotent:outcome.kind==="idempotent",
      ...(outcome.kind==="idempotent"
        ?(interResult?{}:{data:projectDataForUser(outcome.data,usuario)})
        :{sections:projectChangedSectionsPatch(
          outcome.basePayload,outcome.data,usuario,
          {exclude:OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS},
        )}),
      updatedAt:outcome.updatedAt,
      ...(interResult?{inter:{accountId:interResult.account.id,accountSuffix:interResult.accountSuffix,period:interResult.period,checked:interResult.rows.length}}:{}),
      ...(outcome.copied!=null?{copied:outcome.copied}:{}),
      ...(outcome.summary!=null?{summary:outcome.summary}:{}),
    });
  }
  if(FINANCIAL_OPERATIONAL_COMMANDS.has(command.type)&&closedCompanyDreEntries(atual).length){
    return reply(503,{
      error:"Há competência financeira fechada. Este comando financeiro exige a conexão transacional do servidor.",
      code:"CLOSED_DRE_TRANSACTION_REQUIRED",
    });
  }

  // Lookahead/Config/Equipamentos gravam na própria linha assim que ela
  // existir (achado de 20/08/2026 - ver server/domain-row-routing.js);
  // qualquer outro tipo de comando (RH, RDO, Financeiro, Compras...)
  // continua indo para a linha core, exatamente como antes desta
  // separação. Antes de scripts/seed-split-domain-rows.mjs rodar, cai
  // de volta a gravar a linha core inteira - ver linhaEfetivaParaEscrita.
  const domainAlvo=rowForOperationalCommand(command.type);

  const persistir=async(base,resultData)=>{
    // `financialSnapshotData` sempre recebe o `data` COMPLETO mesclado -
    // buildLegacyFinancialFacts precisa de medicoes/pedidos/notasFiscais
    // etc., que não existem em `valorLinha` quando o domínio é uma linha
    // separada (ex.: Equipamentos, que é financeiro).
    const valorLinha=base.domain===DOMAIN_ROW.CORE?resultData:pickDomainFields(resultData,base.domain);
    const save=persistenciaFinanceira
      ?salvarFinanceiroComAuditoria
      :salvarComAuditoria;
    return save({key:keyForDomain(base.domain),expectedUpdatedAt:base.updatedAt,value:valorLinha,
    financialSnapshotData:resultData,rowVersions:base.rowVersions,keepDomain:domainAlvo,actor:usuario,
    action:`operational_${command.type.toLowerCase()}`,
    ...buildOperationalCommandAudit(command)});
  };

  // Um único reenvio não bastava sob concorrência real: qualquer gravação
  // em qualquer outra tela que divida a MESMA linha já derrubava a
  // segunda tentativa. Reexecuta o comando sobre a fotografia mais nova,
  // no mesmo padrão de tentativas limitadas usado acima para o ponto.
  const dominioInicial=linhaEfetivaParaEscrita(domainAlvo,rowVersions);
  let base={payload:atual,domain:dominioInicial,rowVersions,updatedAt:dominioInicial===DOMAIN_ROW.CORE?updatedAt:rowVersions[domainAlvo]};
  for(let attempt=0;attempt<6;attempt+=1){
    const retryScope=validateOperationalCommandScope({user:usuario,data:base.payload,command});
    if(!retryScope.ok)return reply(403,{error:retryScope.error});
    const result=await reconcileImportedStatement(applyOperationalCommand(base.payload,{...command,actorId:usuario.id,actorRole:usuario.role||"",actorObraId:usuario.obraId||"",actorName:usuario.nome||usuario.email||"Usuário autenticado"}),command,usuario,validarImportacaoAutomatica,{allowRentalSettlement:false});
    if(!result.ok)return reply(409,{conflict:true,reason:result.reason,currentUpdatedAt:base.updatedAt});
    if(result.idempotent)return reply(200,{ok:true,idempotent:true,data:projectDataForUser(base.payload,usuario),updatedAt:base.updatedAt,summary:result.summary});
    if(command.type===OPERATIONAL_COMMAND.PAYROLL_FORTNIGHT_CLOSED){
      const check=await checkPayrollCertificates({data:base.payload,periodKey:command.payload.periodKey,db,company:currentCompany()});
      const blocker=payrollCertificateBlocker(check);
      if(blocker)return reply(blocker.status,{error:blocker.error,reason:blocker.error});
    }
    const gravacao=await persistir(base,result.data);
    if(gravacao.applied){
      if(command.type===OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED)await sincronizarComprasAlteradas(base.payload,result.data,usuario);
      if(indicePerfisMudou(base.payload,result.data))await atualizarIndicePerfisSeguro(result.data);
      return reply(200,{
        ok:true,
        sections:projectChangedSectionsPatch(
          base.payload,result.data,usuario,
          {exclude:OPERATIONAL_RESPONSE_EXCLUDED_SECTIONS},
        ),
        updatedAt:gravacao.updatedAt||new Date().toISOString(),
        ...(result.copied!=null?{copied:result.copied}:{}),
        ...(result.summary!=null?{summary:result.summary}:{}),
      });
    }
    const recarregado=await lerLinha();
    const domain=linhaEfetivaParaEscrita(domainAlvo,recarregado.rowVersions);
    base={payload:recarregado.payload,domain,rowVersions:recarregado.rowVersions,updatedAt:domain===DOMAIN_ROW.CORE?recarregado.updatedAt:recarregado.rowVersions[domainAlvo]};
  }
  return reply(503,{
    ok:false,code:"OPERATIONAL_COMMAND_CONCURRENCY_BUSY",
    error:"Há muitas atualizações ao mesmo tempo. O servidor preservou os dados; tente novamente em instantes.",
  });
  
  };
}
