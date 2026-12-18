// Conciliação da MRC pelo Banco Inter: consulta, confirmação de comprovante,
// importação de um movimento e conciliação do período. Extraído de api/data.js
// sem mudar o comportamento: login com PIN não consulta, revisão somente
// leitura não grava, confirmar e importar exigem MRC sem restrição de obra e
// a escrita passa pela trava da empresa (a importação protege o DRE fechado).
import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { projectDataForUser } from "./data-projection.js";
import { interMrcReadAction } from "./inter-mrc-read.js";
import { buildInterImportCommand, confirmInterStatementMatch, selectInterMovement } from "./inter-mrc-sync.js";

export const INTER_MRC_ACTIONS = new Set(["inter-mrc-read", "inter-mrc-match", "inter-mrc-import-one", "inter-mrc-sync"]);

const NO_STORE = { "Cache-Control": "no-store" };
const reply = (status, json) => ({ status, json, headers: NO_STORE });

const mrcConciliationAccess = (company, user, usaPin) =>
  !usaPin && company === "mrc" && ["admin", "financeiro"].includes(user.role) && !user.obraId && podeAcessarAba(user, "conc");

// inter-mrc-sync devolve { run } em vez de resposta: o comando segue pelo
// runOperationalCommand de api/data.js, que é o mesmo caminho dos outros comandos.
export function createInterMrcHandler({
  currentCompany, rateLimitCentral, executarMutacaoEmpresaBloqueada, executarComandoOperacionalBloqueado,
  readInter = interMrcReadAction, hasTransactionalDb = () => Boolean(process.env.POSTGRES_URL_NON_POOLING),
}) {
  return async ({ action, body = {}, usuario, atual, rowVersions, usaPin, readOnlyReview, ip }) => {
    const companyId = currentCompany();
    if (action === "inter-mrc-read") {
      if (usaPin) return { status: 403, json: { error: "Entre com sua conta para consultar o Inter." } };
      const { status, ...result } = await readInter({ companyId, user: usuario,
        accounts: atual.contasBancarias, transactions: atual.transacoes, statements: atual.extratos, body });
      return reply(status, result);
    }
    if (readOnlyReview) return { status: 403, json: { error: "Revisão somente para leitura." } };
    if (action === "inter-mrc-match") {
      if (!mrcConciliationAccess(companyId, usuario, usaPin)) {
        return reply(403, { error: "A confirmação exige acesso à Conciliação da MRC sem restrição de obra." });
      }
      if (!hasTransactionalDb()) return reply(503, { error: "A confirmação exige a conexão transacional do ERP." });
      const { date, amountCents, transactionId, movementKey } = body;
      const reference = String(body.reference || "").trim();
      if (!/^[a-zA-Z0-9_-]{8,128}$/.test(reference) || !Number.isSafeInteger(amountCents) ||
        typeof transactionId !== "string" || !transactionId || transactionId.length > 120 ||
        typeof movementKey !== "string" || !/[a-f0-9]{64}/.test(movementKey) || movementKey.length !== 64) {
        return reply(400, { error: "Informe a referência completa do comprovante do Inter." });
      }
      const subject = `inter-match|${usuario.id}|${ip}`;
      if ((await rateLimitCentral(subject, "status"))?.blocked) return reply(429, { error: "Aguarde alguns minutos para tentar confirmar novamente." });
      const inter = await readInter({ companyId, user: usuario, accounts: atual.contasBancarias, body: { date }, forMatch: true });
      if (!inter.ok) return reply(inter.status, { error: inter.error });
      const outcome = await executarMutacaoEmpresaBloqueada({ actor: usuario, action: "inter_statement_match_confirmed",
        linha: { payload: atual, rowVersions }, mutate: ({ payload: current, updatedAt: lockedUpdatedAt }) => {
          const confirmed = confirmInterStatementMatch(current, { account: inter.account, rows: inter.rows, date, amountCents, transactionId, reference, movementKey }, usuario);
          if (confirmed.error) return { kind: "error", error: confirmed.error };
          if (confirmed.idempotent) return { kind: "idempotent", match: confirmed.match, data: current, updatedAt: lockedUpdatedAt };
          return { kind: "save", data: confirmed.data, match: confirmed.match, updatedAt: lockedUpdatedAt,
            before: { transactionId, confirmed: false }, after: { transactionId, accountId: inter.account.id, evidence: confirmed.proof.evidence } };
        } });
      await rateLimitCentral(subject, outcome.kind === "error" ? "failure" : "success");
      if (outcome.kind === "error") return reply(409, { error: outcome.error });
      const projected = projectDataForUser(outcome.data, usuario);
      return reply(200, { ok: true, match: outcome.match, updatedAt: outcome.updatedAt, sections: { transacoes: projected.transacoes } });
    }
    if (action === "inter-mrc-import-one") {
      if (!mrcConciliationAccess(companyId, usuario, usaPin)) {
        return reply(403, { error: "A importação exige acesso à Conciliação da MRC sem restrição de obra." });
      }
      if (!hasTransactionalDb()) return reply(503, { error: "A importação exige a conexão transacional do ERP." });
      const { date, movementKey } = body;
      if (typeof movementKey !== "string" || !(/^[a-f0-9]{64}$/).test(movementKey)) {
        return reply(400, { error: "Atualize o extrato e selecione o movimento novamente." });
      }
      const inter = await readInter({ companyId, user: usuario, accounts: atual.contasBancarias, body: { date }, forMatch: true });
      if (!inter.ok) return reply(inter.status, { error: inter.error });
      const bank = selectInterMovement(inter.rows, date, movementKey);
      if (!bank) return reply(409, { error: "O Inter não retornou uma referência única para este movimento. Atualize a consulta." });
      const command = buildInterImportCommand({ ...inter, rows: [bank] });
      const outcome = await executarComandoOperacionalBloqueado({ command, usuario, financial: true, protectClosedDre: true,
        interSingle: bank, linha: { payload: atual, rowVersions } });
      if (outcome.kind === "error") return reply(outcome.status || 409, { error: outcome.error });
      const projected = projectDataForUser(outcome.data, usuario);
      return reply(200, { ok: true, link: outcome.link, idempotent: outcome.kind === "idempotent",
        updatedAt: outcome.updatedAt, sections: { transacoes: projected.transacoes, extratos: projected.extratos, historicoConc: projected.historicoConc } });
    }
    // inter-mrc-sync
    if (usaPin) return reply(403, { error: "Entre com sua conta para conciliar pelo Inter." });
    if (!hasTransactionalDb()) return reply(503, { error: "A conciliação pelo Inter exige a conexão transacional do ERP." });
    const bank = await readInter({ companyId, user: usuario, accounts: atual.contasBancarias, forSync: true });
    if (!bank.ok) return reply(bank.status, { error: bank.error });
    return { run: { command: buildInterImportCommand(bank), bank }, headers: NO_STORE };
  };
}
