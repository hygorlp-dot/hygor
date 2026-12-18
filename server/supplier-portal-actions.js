// Portal do fornecedor sem login: cotação e aceite de pedido por link
// assinado. Extraído de api/data.js sem mudar o comportamento: o código do
// link não fica guardado, cada tentativa conta no limite persistente por IP
// e a escrita relê a cotação ou o pedido dentro da trava.
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { storeSupplierResponse } from "../src/domains/compras/supplier-quote-response.js";
import { rowForOperationalCommand } from "./domain-row-routing.js";
import { publicQuoteView, quoteLinkAccess, quoteLinkKey, verifyQuoteLink } from "./supplier-quote-link.js";
import {
  avaliarAcessoAceite, chaveLinkAceite, comandoAceitePorLink, verificarTokenAceite, visaoPublicaPedido,
} from "./supplier-acceptance-link.js";

export const SUPPLIER_PORTAL_ACTIONS = new Set([
  "cotacao-fornecedor-ver", "cotacao-fornecedor-responder", "pedido-aceite-ver", "pedido-aceite-confirmar",
]);

const reply = (status, json, headers) => ({ status, json, ...(headers ? { headers } : {}) });

export function createSupplierPortalHandler({
  lerLinha, executarMutacaoEmpresaBloqueada, rateLimitCentral, sincronizarCotacaoAoVivo, sincronizarPedidoAoVivo,
  currentCompany, hasTransactionalDb = () => Boolean(process.env.POSTGRES_URL_NON_POOLING),
}) {
  const quote = async ({ action, body, ip }) => {
    const subject = `supplier-quote|${ip}`;
    const limit = await rateLimitCentral(subject, "status");
    if (limit?.blocked) return reply(429, { error: "Muitas tentativas. Aguarde e tente novamente." });
    const claims = verifyQuoteLink({ key: quoteLinkKey(), token: body?.token, company: currentCompany() });
    if (!claims) { await rateLimitCentral(subject, "failure"); return reply(404, { error: "Link inválido ou vencido. Solicite outro a Compras." }); }
    const line = await lerLinha(), access = quoteLinkAccess(line.payload, claims);
    if (!access) { await rateLimitCentral(subject, "failure"); return reply(404, { error: "A cotação foi alterada ou não está mais disponível." }); }
    const noStore = { "Cache-Control": "no-store" };
    if (action === "cotacao-fornecedor-ver") return reply(200, { ok: true, cotacao: publicQuoteView(line.payload, access) }, noStore);
    if (!hasTransactionalDb()) return reply(503, { error: "O recebimento seguro está indisponível. Tente novamente mais tarde." }, noStore);
    const actor = { id: `fornecedor:${access.proposal.fornecedorId}`, nome: "Fornecedor pelo portal", role: "fornecedor" };
    const outcome = await executarMutacaoEmpresaBloqueada({
      actor, action: "supplier_quote_response", domain: rowForOperationalCommand(OPERATIONAL_COMMAND.QUOTATION_SAVED), linha: line,
      mutate: async ({ payload: current, updatedAt }) => {
        const locked = quoteLinkAccess(current, claims);
        if (!locked) return { kind: "error", status: 409, error: "A cotação mudou. Solicite outro link." };
        const result = storeSupplierResponse(current, { quoteId: claims.q, proposalId: claims.p, responseId: locked.responseId, scope: locked.scope, body: body || {} });
        if (!result.ok) return { kind: "error", status: 409, error: result.reason };
        if (result.idempotent) return { kind: "idempotent", data: current, updatedAt };
        return { kind: "save", data: result.data, basePayload: current, before: { quoteId: claims.q }, after: { quoteId: claims.q, responseId: locked.responseId, status: "pendente" } };
      },
    });
    if (outcome.kind === "error") { await rateLimitCentral(subject, "failure"); return reply(outcome.status || 409, { error: outcome.error }, noStore); }
    await sincronizarCotacaoAoVivo({ companyId: currentCompany(), quoteId: claims.q, mergedData: outcome.data, actor });
    return reply(200, { ok: true, status: "pendente" }, noStore);
  };

  const acceptance = async ({ action, body, ip }) => {
    const sujeito = `pedido-aceite|${ip}`;
    const limite = await rateLimitCentral(sujeito, "status");
    if (limite?.blocked) return reply(429, { error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." });
    const key = chaveLinkAceite();
    // Código inválido ou vencido não chega a ler a base da empresa.
    if (!verificarTokenAceite({ key, token: body?.token }).ok) {
      await rateLimitCentral(sujeito, "failure");
      return reply(404, { error: avaliarAcessoAceite({ key, token: body?.token, data: {} }).error });
    }
    const linhaAceite = await lerLinha();
    const acesso = avaliarAcessoAceite({ key, token: body?.token, data: linhaAceite.payload });
    if (acesso.falha) {
      await rateLimitCentral(sujeito, "failure");
      return reply(acesso.status, { error: acesso.error });
    }
    // Acerto não zera o contador de falhas do IP.
    if (action === "pedido-aceite-ver") {
      return reply(200, { ok: true, situacao: acesso.situacao, expiraEm: acesso.verificado.expiraEm, pedido: visaoPublicaPedido(linhaAceite.payload, acesso.pedido) });
    }
    const preparado = comandoAceitePorLink({ ...acesso, body: body || {} });
    if (preparado.error) return reply(preparado.status, { error: preparado.error });
    if (!hasTransactionalDb()) return reply(503, { error: "O aceite está temporariamente indisponível." });
    const outcome = await executarMutacaoEmpresaBloqueada({
      actor: preparado.actor, action: "supplier_order_accepted_by_link",
      domain: rowForOperationalCommand(OPERATIONAL_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED),
      linha: linhaAceite,
      mutate: async ({ payload: current, updatedAt }) => {
        // Confere de novo sobre a linha travada: o pedido pode ter mudado.
        const travado = avaliarAcessoAceite({ key, token: body?.token, data: current });
        const novo = travado.falha ? travado : comandoAceitePorLink({ ...travado, body: body || {} });
        if (novo.error) return { kind: "error", status: novo.status, error: novo.error };
        const command = { type: OPERATIONAL_COMMAND.PURCHASE_ORDER_SUPPLIER_ACCEPTED, ...novo.command };
        const executed = applyOperationalCommand(current, command);
        if (!executed.ok) return { kind: "error", status: 409, error: executed.reason, currentUpdatedAt: updatedAt };
        if (executed.idempotent) return { kind: "idempotent", data: current, updatedAt };
        return {
          kind: "save", data: executed.data, basePayload: current,
          before: { command: command.type, entityId: command.payload.orderId },
          after: { command: command.type, idempotencyKey: command.idempotencyKey },
        };
      },
    });
    if (outcome.kind === "error") return reply(outcome.status || 409, { error: outcome.error });
    if (outcome.kind === "save") {
      await sincronizarPedidoAoVivo({ companyId: currentCompany(), orderId: acesso.verificado.orderId, mergedData: outcome.data, actor: preparado.actor });
    }
    return reply(200, { ok: true });
  };

  return async request => (request.action.startsWith("cotacao-fornecedor-") ? quote(request) : acceptance(request));
}
