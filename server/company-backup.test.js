import { afterEach, expect, it, vi } from "vitest";
import { createDecipheriv, createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";
import { createCompanyBackup } from "./company-backup.js";
import { runWithCompany } from "./company-context.js";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { DOMAIN_ROW, mergeDomainRows } from "./domain-row-routing.js";
import { getOrCreateFolder, graph, refresh, rootItem } from "./microsoft/graph.js";
import { desfazerConciliacao } from "../src/domains/conciliacao/mutations.js";
import { buildFinancialLedger } from "../src/domains/financeiro/ledger.js";
import { companyFileReference, parseCompanyFileReference } from "../src/domains/arquivos/company-file-reference.js";
import { resolveCompanyFile } from "./company-files.js";

vi.mock("./microsoft/graph.js", () => ({
  getOrCreateFolder: vi.fn(),
  graph: vi.fn(),
  refresh: vi.fn(),
  rootItem: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("pagina o backup por empresa e restaura o inventário conferido em um banco descartável", async () => {
  vi.stubEnv("COMPANY_ISOLATION_ENABLED", "true");
  const encryptionKey = Buffer.alloc(32, 7);
  vi.stubEnv("BACKUP_ENCRYPTION_KEY", encryptionKey.toString("base64"));
  vi.mocked(refresh).mockResolvedValue({accessToken: "synthetic-token"});
  vi.mocked(rootItem).mockResolvedValue({id: "root", parentReference: {driveId: "drive"}});
  vi.mocked(getOrCreateFolder).mockResolvedValue({id: "folder"});
  const files = new Map();
  vi.mocked(graph).mockImplementation(async (_token, path, options) => {
    if (path.endsWith("createUploadSession")) {
      const {item} = JSON.parse(options.body);
      return {json: async () => ({uploadUrl: item.name})};
    }
    if (path.includes("/children?")) {
      return {json: async () => ({value: [...files].map(([name, body]) => ({
        id: name, name, file: {}, size: body.length,
      }))})};
    }
    const name = path.split("/").at(-2);
    return {arrayBuffer: async () => files.get(name)};
  });
  vi.stubGlobal("fetch", vi.fn(async (name, options) => {
    files.set(name, Buffer.from(options.body));
    return {ok: true};
  }));

  const attachmentName = "mrc/obra-1/2026/35136ece-8161-4cb3-89a2-b9d6a4ad470c.txt";
  const attachment = Buffer.from("Evidência de vistoria sintética.\n", "utf8");
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  // A cópia dos objetos é separada do arquivo lógico do OneDrive.
  const objectCopy = { name: attachmentName, sha256: digest(attachment), bytes: attachment.toString("base64") };
  const core = {
    obras: [{ id: "obra-1", name: "Obra de teste" }],
    comercial: { contratos: [{ id: "contrato-1", obraId: "obra-1" }] },
    medicoes: [{
      id: "entrada-1", obraId: "obra-1", contratoId: "contrato-1", numeroParcela: "E",
      naturezaReceita: "contraprestacao_antecipada", origem: "geracao_contrato", status: "emitida",
      competencia: "2026-01", valorPrevisto: 1000, valorRecebido: 300, version: 3,
      billingDetails: { documento: "COB-1", emissao: "2026-02-03", vencimento: "2026-02-10", retencao: 0 },
      recebimentos: [{ id: "baixa-1", valor: 300, data: "2026-01-28", origem: "banco", transacaoId: "extrato-1" }],
    }],
    transacoes: [
      {
        id: "extrato-1", data: "2026-01-28", valor: 300, status: "conciliado",
        vinculo: { tipo: "medicao", id: "entrada-1" },
        gerados: [{ tipo: "recebimentoMedicao", id: "baixa-1", entidadeId: "entrada-1" }],
      },
      {
        id: "extrato-2", data: "2026-02-15", valor: 50, status: "conciliado",
        vinculo: { tipo: "rentalInvoice", id: "locacao-1", receiptId: "baixa-locacao-1", paymentId: "espelho-locacao-1" },
      },
    ],
    payments: [{ id: "espelho-locacao-1", rentalInvoiceId: "locacao-1", transacaoId: "extrato-2", amount: 50 }],
  };
  const equipment = {
    rentalInvoiceReceipts: [{
      id: "baixa-locacao-1", invoiceId: "locacao-1", status: "confirmed", amountCents: 5000,
      paymentDate: "2026-02-15", transactionId: "extrato-2",
    }],
  };
  const operationalRows = [
    { key: "arced_ponto_v1", value: encodeAppData(core), updated_at: "2026-11-30T11:00:00.000Z" },
    { key: "arced_ponto_v1__equipamentos", value: equipment, updated_at: "2026-11-30T11:30:00.000Z" },
  ].map(row => ({ company_id: "mrc", ...row }));
  const records = [...operationalRows, ...Array.from({ length: 1003 }, (_, index) => ({
    company_id: "mrc",
    key: `registro-${String(index).padStart(4, "0")}`,
    value: { amountInCents: index * 11, description: "Medição ✓",
      ...(index===0 ? {attachment:companyFileReference(attachmentName)} : {}) },
    updated_at: "2026-11-30T12:00:00.000Z",
  }))];
  const source = [
    ...records,
    { company_id: "arcd", key: records[0].key, value: { otherCompany: true } },
    { company_id: "mrc", key: "onedrive_auth_v1", value: { excluded: true } },
  ];
  let calls = 0;
  const db = { from: vi.fn(() => {
    let companyId;
    let afterKey;
    let sorted = false;
    const page = (offset, limit) => {
      const rows = source.filter(row => row.company_id === companyId && (!afterKey || row.key > afterKey));
      if (sorted) rows.sort((a, b) => a.key.localeCompare(b.key));
      const data = rows.slice(offset, offset + limit);
      if (++calls === 1) source.splice(0, 1);
      return { data, error: null };
    };
    const query = {
      select: () => query,
      eq: (_column, value) => { companyId = value; return query; },
      order: () => { sorted = true; return query; },
      gt: (_column, value) => { afterKey = value; return query; },
      limit: value => page(0, value),
      range: (from, to) => page(from, to - from + 1),
    };
    return query;
  }) };
  const backup = createCompanyBackup(db);
  await runWithCompany("mrc", async () => {
    expect(backup.backupFolder()).toBe("00 - Backups MRC");
    const created = await backup.criarBackupOneDrive({}, "qa");
    expect(created).toMatchObject({ok: true, recordCount: 1005});
    const manifest = JSON.parse(files.get(`${created.name}.manifest.json`).toString());
    expect(manifest.records.map(record => record.key)).toEqual(records.map(record => record.key));
    expect(await backup.verificarBackupOneDrive({})).toMatchObject({
      ok: true, name: created.name, recordCount: 1005, sha256: created.sha256,
    });
    const body = files.get(created.name);
    const headerLength = Buffer.byteLength("ARCD-BACKUP-1\n");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, body.subarray(headerLength, headerLength + 12));
    decipher.setAuthTag(body.subarray(headerLength + 12, headerLength + 28));
    const plain = gunzipSync(Buffer.concat([decipher.update(body.subarray(headerLength + 28)), decipher.final()]));
    const { companyId, records: restored } = JSON.parse(plain.toString("utf8"));
    const restoredDb = await PGlite.create();
    try {
      await restoredDb.exec(`create table company_app_data (
        company_id text, key text, value jsonb, updated_at timestamptz,
        primary key (company_id, key)
      )`);
      await restoredDb.query(`insert into company_app_data
        select $1, r.key, r.value, r."updatedAt"
        from jsonb_to_recordset($2::jsonb) as r(key text, value jsonb, "updatedAt" timestamptz)`,
      [companyId, JSON.stringify(restored)]);
      const { rows } = await restoredDb.query("select * from company_app_data order by key");
      expect(rows).toEqual(records.map(record => ({ ...record, updated_at: new Date(record.updated_at) })));

      const recoveredCore = rows.find(row => row.key === "arced_ponto_v1");
      const recoveredEquipment = rows.find(row => row.key === "arced_ponto_v1__equipamentos");
      const recovered = mergeDomainRows(decodeAppData(recoveredCore.value), {
        [DOMAIN_ROW.EQUIPAMENTOS]: decodeAppData(recoveredEquipment.value),
      });
      const [entry] = recovered.medicoes;
      const [receipt] = entry.recebimentos;
      expect(entry).toMatchObject({ id: "entrada-1", naturezaReceita: "contraprestacao_antecipada", version: 3 });
      expect(recovered.comercial.contratos.find(item => item.id === entry.contratoId)?.obraId).toBe(entry.obraId);
      expect(recovered.transacoes.find(item => item.id === receipt.transacaoId)?.vinculo.id).toBe(entry.id);
      const [rentalReceipt] = recovered.rentalInvoiceReceipts;
      const rentalLink = recovered.transacoes.find(item => item.id === rentalReceipt.transactionId)?.vinculo;
      expect(rentalLink).toMatchObject({ receiptId: rentalReceipt.id, id: rentalReceipt.invoiceId });
      expect(recovered.payments.find(item => item.id === rentalLink.paymentId)?.transacaoId).toBe(rentalReceipt.transactionId);

      const entryEvents = buildFinancialLedger(recovered).events.filter(event => event.sourceId === entry.id);
      expect(entryEvents.map(event => event.effect).sort()).toEqual([
        "cash_in", "contract_liability_increase", "contract_liability_increase", "receivable_decrease", "receivable_increase",
      ]);
      expect(entryEvents.find(event => event.effect === "cash_in")).toMatchObject({
        id: "medicao:entrada-1:receipt:baixa-1:cash", amountCents: 30000, date: "2026-01-28", transactionId: "extrato-1",
      });
      expect(entryEvents.find(event => event.effect === "receivable_increase")).toMatchObject({
        id: "medicao:entrada-1:receivable", documentNumber: "COB-1", amountCents: 100000, date: "2026-02-03",
      });

      const reversed = desfazerConciliacao(recovered, "extrato-1", { id: "fin-1", nome: "Operador de teste" }, "Ensaio de recuperação");
      expect(reversed.resumo.ok).toBe(true);
      expect(reversed.data.medicoes[0]).toMatchObject({
        id: "entrada-1", naturezaReceita: "contraprestacao_antecipada", valorRecebido: 0,
        billingDetails: { documento: "COB-1" }, recebimentos: [{ id: "baixa-1", status: "estornado" }],
      });
      expect(reversed.data.transacoes[0]).toMatchObject({ id: "extrato-1", status: "pendente", vinculo: null });
      expect(reversed.data.transacoes[1]).toEqual(recovered.transacoes[1]);
      const afterReversal = buildFinancialLedger(reversed.data).events.filter(event => event.sourceId === entry.id);
      expect(afterReversal.map(event => event.effect).sort()).toEqual(["contract_liability_increase", "receivable_increase"]);

      const { rows: [storedAttachment] } = await restoredDb.query(`select value from company_app_data
        where company_id=$1 and key=$2`, [companyId, "registro-0000"]);
      const reference = storedAttachment.value.attachment;
      const object = parseCompanyFileReference(reference);
      expect(object).toMatchObject({companyId, projectId: "obra-1", name: objectCopy.name});
      const restoredObjects = new Map();
      const createSignedUrl=vi.fn(async name=>restoredObjects.has(name)
        ? {data:{signedUrl:`https://storage.test/${name}`}}
        : {error:{message:"ausente"}});
      const storage={from: vi.fn(()=>({createSignedUrl}))};
      const access={reference,companyId,user:{role:"engenheiro",active:true,obraId:"obra-1"},works:recovered.obras,storage};
      expect((await resolveCompanyFile(access)).status).toBe(404);
      const recoveredBytes=Buffer.from(objectCopy.bytes,"base64");
      expect(digest(recoveredBytes)).toBe(objectCopy.sha256);
      restoredObjects.set(objectCopy.name,recoveredBytes);
      expect((await resolveCompanyFile(access)).status).toBe(200);
      expect(storage.from).toHaveBeenLastCalledWith(object.bucket);
      expect(createSignedUrl).toHaveBeenLastCalledWith(object.name,300);
      expect(restoredObjects.get(object.name)).toEqual(attachment);
      createSignedUrl.mockClear();
      expect((await resolveCompanyFile({...access,companyId:"arcd"})).status).toBe(403);
      expect(createSignedUrl).not.toHaveBeenCalled();
    } finally {
      await restoredDb.close();
    }
  });
  expect(calls).toBe(3);
}, 15000);
