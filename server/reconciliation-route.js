// Comando da Conciliação (vincular, baixar, desfazer, corrigir duplicidade).
// Extraído de api/data.js sem mudar o comportamento: mesma autorização,
// idempotência por chave e hash do payload, competência aberta, DRE fechado
// imutável, gravação transacional (multi-linha para locação, receita
// automática e estorno) e, sem conexão transacional, nova tentativa limitada.
import crypto from "crypto";
import { DOMAIN_ROW } from "./domain-row-routing.js";
import { closedCompanyDreEntries } from "./financial-closing-read.js";
import { validarConciliacaoEmCompetenciaAberta } from "./closed-dre-command-period.js";
import { applyReconciliationCommand, RECONCILIATION_COMMAND } from "./reconciliation-command.js";
import { authorizeReconciliationCommand } from "./reconciliation-policy.js";
import { executeReconciliationWithRetry } from "./reconciliation-execution.js";
import { projectReconciliationPatch } from "./reconciliation-response.js";
import { projectDataForUser } from "./data-projection.js";

const RECONCILIATION_COMMANDS = new Set(Object.values(RECONCILIATION_COMMAND));
const reply = (status, json) => ({ status, json });

export function createReconciliationRoute({
  executarMutacaoMultiLinha, executarMutacaoEmpresaBloqueada, validarImutabilidadeDreFechado,
  salvarFinanceiroComAuditoria, sincronizarPedidosConciliacao, sincronizarComprasAlteradas, lerLinha,
  hasTransactionalDb = () => Boolean(process.env.POSTGRES_URL_NON_POOLING),
}) {
  return async ({ body, usuario, atual, updatedAt, rowVersions, linha }) => {
      const command=body?.command||{};
      if(!RECONCILIATION_COMMANDS.has(command.type))return reply(400,{error:"Comando de conciliação inválido."});
      if(command.type===RECONCILIATION_COMMAND.REPAIR_COMPANY_EXPENSE_DUPLICATE){
        const authorization=authorizeReconciliationCommand(atual,command,usuario);
        if(!authorization.ok)return reply(403,{error:authorization.error});
        if(!hasTransactionalDb())return reply(503,{
          error:"A correção de duplicidade exige a conexão transacional do servidor.",
          code:"RECONCILIATION_TRANSACTION_REQUIRED",
        });
      }
      if([RECONCILIATION_COMMAND.LINK_PARTIAL_CASH,RECONCILIATION_COMMAND.REVERSE_PARTIAL_CASH].includes(command.type)&&!hasTransactionalDb())return reply(503,{error:"Vínculos parciais exigem a conexão transacional do servidor. Nenhum vínculo foi salvo."});
      if(command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION&&usuario.role!=="admin")return reply(403,{error:"Somente administrador pode desfazer uma conciliação."});
      if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(command.idempotencyKey||"")))return reply(400,{error:"Chave idempotente de conciliação inválida."});

      const transactionId=String(command.payload?.transactionId||"");
      const canonicalPayload=JSON.stringify(command.payload||{},(_,value)=>
        value&&typeof value==="object"&&!Array.isArray(value)
          ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]]))
          :value);
      const payloadHash=crypto.createHash("sha256").update(canonicalPayload).digest("hex");
      const rentalWrite=[RECONCILIATION_COMMAND.LINK_RENTAL_COLLECTION,RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT].includes(command.type)
        ||(command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION&&
          (command.payload?.expectedBatchVersion!==undefined||['rentalInvoice','rentalInvoiceBatch'].includes(atual.transacoes?.find(tr=>tr.id===transactionId)?.vinculo?.tipo)));
      const automaticIncome=command.type===RECONCILIATION_COMMAND.AUTO_MATCH&&atual.transacoes?.some(tr=>tr.id===transactionId&&tr.valor>0);
      if(rentalWrite&&!hasTransactionalDb()){
        return reply(503,{error:"A baixa de locação exige gravação transacional. Nenhuma fatura foi alterada."});
      }
      const execute=base=>{
        const authorization=authorizeReconciliationCommand(base,command,usuario);
        if(!authorization.ok)return {forbidden:true,error:authorization.error};
        const already=(base.reconciliationCommandLog||[]).find(item=>item.idempotencyKey===command.idempotencyKey);
        if(already){
          if(already.actorId!==usuario.id||already.type!==command.type||already.transactionId!==transactionId||
            (already.payloadHash&&already.payloadHash!==payloadHash)){
            return {code:"RECONCILIATION_COMMAND_CONFLICT",error:"A chave de conciliação já foi usada. Atualize e confira o movimento antes de tentar novamente."};
          }
          if(!already.payloadHash)return {
            code:"RECONCILIATION_LEGACY_RECEIPT",
            error:"Existe um registro anterior desta conciliação. Atualize e confira o movimento e o histórico antes de tentar novamente.",
          };
          return {idempotent:true,data:base,receipt:already};
        }
        const closedReconciliation=validarConciliacaoEmCompetenciaAberta(base,command);
        if(!closedReconciliation.ok)return {
          error:closedReconciliation.error,code:closedReconciliation.code,
          closedCompetence:closedReconciliation.competence,
          transactionId:closedReconciliation.transactionId,
        };
        const result=applyReconciliationCommand(base,command,usuario);
        if(!result?.resumo?.ok)return {error:result?.resumo?.motivo||"Não foi possível conciliar a transação."};
        if(command.type===RECONCILIATION_COMMAND.AUTO_MATCH&&result.resumo.vinculo?.tipo==='rentalInvoice'&&
          (!automaticIncome||!hasTransactionalDb()))return {error:"Atualize a fila e confira a conexão transacional para baixar a locação."};
        const purchaseOrderIds=(result.data.pedidos||[]).filter(order=>JSON.stringify(order)!==JSON.stringify((base.pedidos||[]).find(item=>item.id===order.id))).map(order=>order.id);
        const auditEntry={id:crypto.randomUUID(),idempotencyKey:command.idempotencyKey,type:command.type,transactionId,actorId:usuario.id,payloadHash,createdAt:new Date().toISOString(),resumo:result.resumo,purchaseOrderIds};
        return {data:{...result.data,reconciliationCommandLog:[...(result.data.reconciliationCommandLog||[]),auditEntry].slice(-1000)},resumo:result.resumo};
      };
      if(hasTransactionalDb()){
        const executeLocked=rentalWrite||automaticIncome||command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION
          ?options=>executarMutacaoMultiLinha({...options,domains:[DOMAIN_ROW.CORE,DOMAIN_ROW.EQUIPAMENTOS],linha})
          :executarMutacaoEmpresaBloqueada;
        const outcome=await executeLocked({
          actor:usuario,
          action:`reconciliation_${String(command.type).toLowerCase()}`,
          financial:true,
          linha:{payload:atual,rowVersions},
          mutate:async({payload:current,updatedAt:lockedUpdatedAt,transaction})=>{
            const executed=execute(current);
            if(executed.forbidden)return {kind:"error",status:403,error:executed.error};
            if(executed.error)return {
              kind:"error",status:409,error:executed.error,
              code:executed.code,closedCompetence:executed.closedCompetence,
              currentUpdatedAt:lockedUpdatedAt,
            };
            if(executed.idempotent)return {
              kind:"idempotent",data:current,updatedAt:lockedUpdatedAt,receipt:executed.receipt,
            };
            const closedGuard=await validarImutabilidadeDreFechado({
              before:current,after:executed.data,
            });
            if(!closedGuard.ok)return {
              kind:"error",status:409,error:closedGuard.error,code:closedGuard.code,
              closedDreChanges:closedGuard.changes||[],
                  };
            const beforeTransaction=(current.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
            const afterTransaction=(executed.data?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
            return {
              kind:"save",data:executed.data,resumo:executed.resumo,basePayload:current,
              before:{transaction:beforeTransaction},
              after:{transaction:afterTransaction,command:{type:command.type,idempotencyKey:command.idempotencyKey}},
            };
          },
        });
        if(outcome.kind==="error")return reply(outcome.status||409,{
          error:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedCompetence?{closedCompetence:outcome.closedCompetence}:{}),
          ...(outcome.closedDreChanges?.length?{closedDreChanges:outcome.closedDreChanges}:{}),
          ...(outcome.currentUpdatedAt?{currentUpdatedAt:outcome.currentUpdatedAt}:{}),
        });
        if(outcome.kind==="idempotent"){
          await sincronizarPedidosConciliacao(outcome.data,outcome.receipt,usuario);
          return reply(200,{
          ok:true,idempotent:true,resumo:outcome.receipt.resumo||{ok:true},
          data:projectDataForUser(outcome.data,usuario),updatedAt:outcome.updatedAt,
          });
        }
        await sincronizarComprasAlteradas(outcome.basePayload,outcome.data,usuario);
        return reply(200,{
          ok:true,resumo:outcome.resumo,updatedAt:outcome.updatedAt,
          sections:projectReconciliationPatch(outcome.basePayload,outcome.data,usuario),
        });
      }
      if(closedCompanyDreEntries(atual).length)return reply(503,{
        error:"Há competência financeira fechada. A conciliação exige a conexão transacional do servidor.",
        code:"CLOSED_DRE_TRANSACTION_REQUIRED",
      });
      const persist=async(base,executed)=>{
        const beforeTransaction=(base.payload?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
        const afterTransaction=(executed.data?.transacoes||[]).find(item=>String(item.id)===transactionId)||null;
        return salvarFinanceiroComAuditoria({
          expectedUpdatedAt:base.updatedAt,
          value:executed.data,
          rowVersions,
          actor:usuario,
          action:`reconciliation_${String(command.type).toLowerCase()}`,
          before:{transaction:beforeTransaction},
          after:{transaction:afterTransaction,command:{type:command.type,idempotencyKey:command.idempotencyKey}},
        });
      };
      const outcome=await executeReconciliationWithRetry({
        initial:{payload:atual,updatedAt},execute,persist,reload:lerLinha,maxAttempts:6,
      });
      if(outcome.kind==="error"){
        return reply(outcome.forbidden?403:409,{
          error:outcome.error,
          ...(outcome.code?{code:outcome.code}:{}),
          ...(outcome.closedCompetence?{closedCompetence:outcome.closedCompetence}:{}),
          ...(outcome.forbidden?{}:{conflict:outcome.attempts>1,currentUpdatedAt:outcome.base?.updatedAt}),
        });
      }
      if(outcome.kind==="idempotent"){
        await sincronizarPedidosConciliacao(outcome.base.payload,outcome.receipt,usuario);
        return reply(200,{
        ok:true,idempotent:true,resumo:outcome.receipt.resumo||{ok:true},
        data:projectDataForUser(outcome.base.payload,usuario),updatedAt:outcome.base.updatedAt,
        });
      }
      if(outcome.kind==="busy")return reply(503,{
        error:"O servidor está processando outras alterações. A conciliação não foi perdida; tente confirmar novamente.",
        code:"RECONCILIATION_CONCURRENCY_BUSY",retryable:true,currentUpdatedAt:outcome.base?.updatedAt,
      });
      // Sem concorrência, devolvemos somente as seções confirmadas pelo
      // comando. Se foi preciso reexecutar sobre uma versão mais nova, a
      // fotografia completa continua sendo enviada para incorporar também as
      // mudanças do outro operador.
      await sincronizarComprasAlteradas(outcome.base.payload,outcome.executed.data,usuario);
      const resposta={
        ok:true,resumo:outcome.executed.resumo,
        updatedAt:outcome.saved.updatedAt||new Date().toISOString(),
      };
      if(outcome.attempts===1){
        resposta.sections=projectReconciliationPatch(outcome.base.payload,outcome.executed.data,usuario);
      }else{
        resposta.data=projectDataForUser(outcome.executed.data,usuario);
      }
      return reply(200,resposta);
  };
}
