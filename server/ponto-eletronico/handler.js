import { lerConfiguracaoOperacao, tratarOperacaoMonitor } from "./operacao/servico.js";
import { atorFiscal, empregadosFiscais } from "./fiscal/cadastro.js";
// Ações do app "Ponto de Obra" (REP-P) - despachadas por api/data.js para
// toda action que começa com "ponto-" (sem criar uma rota nova na Vercel).
//
// Dois tipos de chamador:
// - ARCD (usuário logado): parear/revogar aparelho, PIN de responsável,
//   consultar marcações e situação da biometria;
// - aparelho da obra (token próprio, Authorization: Bearer): parear,
//   sincronizar cadastro e hora, enviar marcações, fotos e biometria.
//
// Funcionários vêm da base única do ARCD (data.employees) - o app não tem
// cadastro próprio.
//
// Registros de ponto (docs/REP-P-ARQUITETURA.md):
// - formato 2 (atual): o aparelho manda EVENTOS com sequência local; a ARP
//   (./arp/) atribui o NSR fiscal POR ESTABELECIMENTO numa transação do banco
//   (ponto_arp_registrar, migration 017) e responde por evento;
// - formato 1 (LEGADO, apps antigos): "nsr" por aparelho em ponto_marcacoes
//   (migration 016) - continua aceito para não perder batida, sem NSR fiscal.
// A hora vem da fonte de hora oficial (./tempo/), não de new Date() solto.
import crypto from "node:crypto";
import { criarArmazenamentoFotos } from "./fotos.js";
import { consultarEquipeObras } from "./equipe-obras.js";
import { projectDataForUser } from "../data-projection.js";
import { podeAcessarAba } from "../../src/domains/administracao/abas-acesso.js";
import { calcularHashMarcacao, validarMarcacao, verificarCadeia, HASH_INICIAL, sequenciaLegadaDoAparelho } from "../../src/domains/ponto-eletronico/marcacao.js";
import { funcionariosAtivos, terceirizadosDaObra } from "../../src/domains/ponto-eletronico/funcionarios.js";
import { LIMITE_FOTO_BYTES } from "../../src/domains/ponto-eletronico/foto.js";
import { validarEstabelecimento, pendenciasFiscais } from "../../src/domains/ponto-eletronico/estabelecimento.js";
import { situacaoRepP } from "../../src/domains/ponto-eletronico/rep-p.js";
import { proporApropriacoes, validarApropriacao } from "../../src/domains/ponto-eletronico/apropriacao.js";
import { intervaloDoDia, dataLocal } from "../../src/domains/ponto-eletronico/painel.js";
import { consultarBancoHoras } from "./consulta-banco-horas.js";
import { consultarDocumentosFiscais } from "./fiscal/endpoint.js";
import { ErroFiscal } from "./fiscal/campos.js";
import { autorizarAutomacao, comprovantesIndividuais, executarAutomacaoFiscal } from "./fiscal/acesso.js";
import { criarArp } from "./arp/arp.js";
import { POLITICA_PADRAO, criarFonteHora } from "./tempo/fonte-hora.js";

export const BUCKET_PONTO = "ponto-obra";
export const PAPEIS_GESTAO = new Set(["admin", "rh", "engenheiro"]);
export const PAPEIS_CONSULTA = new Set(["admin", "rh", "engenheiro", "engenheiro_auditor", "financeiro"]);
// Dados fiscais do estabelecimento (inscrição, CNO...): só admin e RH.
export const PAPEIS_FISCAL = new Set(["admin", "rh"]);
export const PIN_ITERACOES = 60000;
const VALIDADE_CODIGO_MS = 30 * 60 * 1000;
const MAX_MARCACOES_POR_LOTE = 500;
const MODELO_FACIAL_LEGADO = "mobilefacenet-192-apache2";
const MAX_FOTO_BYTES = LIMITE_FOTO_BYTES;  // mesmo limite que o app respeita antes de enviar

const sha256 = valor => crypto.createHash("sha256").update(valor).digest("hex");
const texto = v => String(v ?? "").trim();
const erro = (status, mensagem, extra = {}) => ({ status, json: { error: mensagem, ...extra } });
const ok = json => ({ status: 200, json });

export const gerarCodigoPareamento = () => String(crypto.randomInt(0, 100_000_000)).padStart(8, "0");
export const gerarTokenAparelho = () => crypto.randomBytes(32).toString("base64url");
export const hashPin = (pin, salt, iteracoes = PIN_ITERACOES) =>
  crypto.pbkdf2Sync(String(pin), String(salt), iteracoes, 32, "sha256").toString("hex");

const decodificarFoto = base64 => {
  const limpo = texto(base64).replace(/^data:image\/jpeg;base64,/, "");
  if (!limpo) return null;
  const buffer = Buffer.from(limpo, "base64");
  if (buffer.length < 2 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return { invalida: "a foto precisa ser JPEG" };
  if (buffer.length > MAX_FOTO_BYTES) return { invalida: "foto acima de 1,5 MB" };
  return { buffer, sha256: sha256(buffer) };
};

// Identificação do aparelho que o app manda (ponto-parear / ponto-sincronizar):
// só campos conhecidos, texto curto - nada pessoal e nada arbitrário no banco.
const CAMPOS_APARELHO = ["marca", "modelo", "android", "build", "commit"];
export const limparAparelho = bruto => Object.fromEntries(CAMPOS_APARELHO
  .filter(k => bruto && typeof bruto === "object" && bruto[k] !== undefined && bruto[k] !== null && texto(bruto[k]))
  .map(k => [k, texto(bruto[k]).slice(0, 80)]));
const limparVersao = v => texto(v).slice(0, 40);
// Fila que o app informa na sincronização: só contagens, com a hora do servidor.
const CAMPOS_FILA = ["pendentes", "fotos", "fotosComProblema", "arquivadasSemEnvio"];
export const limparFila = (bruto, quando) => {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const n = v => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(1_000_000, Math.trunc(Number(v)))) : 0);
  return { ...Object.fromEntries(CAMPOS_FILA.map(k => [k, n(bruto[k])])), em: quando.toISOString() };
};

const linhaDispositivo = d => ({
  id: d.id, obraId: d.obra_id, nome: d.nome, status: d.status, appVersao: d.app_versao,
  aparelho: d.aparelho || {}, ultimoContatoEm: d.ultimo_contato_em, ultimoGps: d.ultimo_gps,
  estabelecimentoId: d.estabelecimento_id || null,
  // Sequência LOCAL do aparelho (não é NSR). A "legada" é a do formato 1.
  ultimaSequenciaLocal: Number(d.ultima_sequencia_local || 0), ultimaSequenciaLegada: Number(d.ultimo_nsr || 0),
  criadoEm: d.criado_em, criadoPor: d.criado_por, revogadoEm: d.revogado_em,
});

// Formato 1 (LEGADO): o "nsr" gravado era a sequência do aparelho - sai como
// sequência local; NSR fiscal não existe para esses registros.
const linhaMarcacao = m => ({
  id: m.id, eventId: m.id, formato: 1, dispositivoId: m.dispositivo_id, obraId: m.obra_id,
  nsr: null, localSequence: sequenciaLegadaDoAparelho(m), legacyDeviceSequence: sequenciaLegadaDoAparelho(m),
  estabelecimentoId: null, fiscalHash: null, situacaoFiscal: "legado_sem_nsr",
  tipoRegistro: m.tipo_registro,
  employeeId: m.employee_id, terceiroId: m.terceiro_id, marcadoEm: m.marcado_em, horaConfiavel: m.hora_confiavel,
  relogioAlterado: m.relogio_alterado, metodo: m.metodo, confianca: m.confianca === null ? null : Number(m.confianca),
  encarregadoId: m.encarregado_id, gps: m.gps, temFoto: !!m.foto_sha256, recebidoEm: m.recebido_em,
});

// Formato 2: evento local + (se for ponto aceito) registro fiscal da ARP.
// obraId/obraCapturaId = obra do APARELHO onde a batida aconteceu (captura),
// não a lotação do funcionário nem a obra apropriada.
const linhaEvento = ({ evento: e, fiscal: f }) => ({
  id: e.event_id, eventId: e.event_id, formato: 2, dispositivoId: e.dispositivo_id, obraId: e.obra_id, obraCapturaId: e.obra_id,
  nsr: f ? Number(f.nsr) : null, localSequence: Number(e.local_sequence), estabelecimentoId: e.estabelecimento_id || null,
  fiscalHash: f?.fiscal_hash || null, gravadoEm: f?.gravado_em || null,
  situacaoFiscal: f ? "registrado" : e.tipo_registro === "acesso_terceiro" ? "acesso_sem_nsr" : "sem_nsr",
  tipoRegistro: e.tipo_registro, employeeId: e.employee_id, terceiroId: e.terceiro_id, marcadoEm: e.marcado_em,
  tipoEvento: e.payload?.versaoJornada === 1 ? e.payload.tipoEvento : null,
  horaConfiavel: e.hora_confiavel, relogioAlterado: e.relogio_alterado, fonteHora: e.fonte_hora,
  idadeReferenciaMs: e.idade_referencia_ms === null ? null : Number(e.idade_referencia_ms),
  metodo: e.metodo, confianca: e.confianca === null ? null : Number(e.confianca),
  encarregadoId: e.encarregado_id, gps: e.gps, temFoto: !!e.foto_sha256, recebidoEm: e.recebido_em,
});

const linhaEstabelecimento = (e, obras = []) => ({
  id: e.id, nome: e.nome, tipoInscricao: e.tipo_inscricao, numeroInscricao: e.numero_inscricao,
  cno: e.cno, caepf: e.caepf, cei: e.cei, timezone: e.timezone, ativo: e.ativo, obras,
});

const caminhoFotoMarcacao = (obraId, marcadoEm, id) => `marcacoes/${obraId}/${String(marcadoEm).slice(0, 10)}/${id}.jpg`;

// fonteHora: fonte de hora oficial (tempo/fonte-hora.js). Sem ela, monta a
// padrão (relógio do host + última verificação NTP gravada). "agora" só
// existe para os testes fixarem o relógio do host.
// verificarHoraNtp: async () => medição (tempo/ntp.js verificarHora), usada
// pela ação ponto-tempo-verificar.
export function criarTratadorPonto({ db, company, autenticarUsuario, lerDados, lerDadosPainel = lerDados, integrarJornadas, agora: agoraDoHost, fonteHora, verificarHoraNtp, politicaHora = POLITICA_PADRAO, armazenamentoFotos, lerConfigFiscal = async () => null, servicosAssinatura, lerServicosAssinatura = async () => servicosAssinatura, lerSegredoAutomacao = () => undefined, lerConfigOperacao = () => lerConfiguracaoOperacao(), habilitarRelogioAuditavel = !!process.env.PONTO_OPERACAO_CONFIG_JSON,
  // limitarTentativas(sujeito, "status" | "failure" | "success") -> { blocked, retry } | null (limitador central da API).
  // exigirPinNoCadastro: só ligar depois que todos os aparelhos enviarem o PIN (o APK18 não envia).
  limitarTentativas = async () => null, exigirPinNoCadastro = process.env.PONTO_EXIGIR_PIN_NO_SERVIDOR === "1" }) {
  const fotosPonto = armazenamentoFotos || criarArmazenamentoFotos({ db, company });
  const fonte = fonteHora || criarFonteHora({
    relogioHost: agoraDoHost ? () => agoraDoHost().getTime() : () => Date.now(),
    politica: politicaHora,
    ...(habilitarRelogioAuditavel ? { lerAjuste: async () => {
      const {data,error}=await db.from("ponto_operacao_relogios").select("correcao_ms,revisao").eq("company_id",company).maybeSingle();
      if(error)throw error;return data;
    } } : {}),
    ultimaVerificacao: async () => {
      const { data, error } = await db.from("ponto_tempo_verificacoes").select("*").eq("ok", true).in("fonte", ["ntp", `monitor_ntp:${company}`]).order("verificado_em", { ascending: false }).limit(1);
      if (error) throw error;
      const v = data?.[0];
      return v ? { ok: true, servidor: v.servidor, verificadoEm: v.verificado_em, offsetMs: Number(v.offset_ms), incertezaMs: v.incerteza_ms === null ? null : Number(v.incerteza_ms) } : null;
    },
  });
  const agora = () => fonte.agora();
  // Uma falha na integração não desfaz nem impede o recibo da batida original.
  const integrar = async eventos => {
    if(!integrarJornadas)return undefined;
    try {return await integrarJornadas(eventos);}
    catch {return {pending:true};}
  };
  const arp = criarArp({ db, company, fonteHora: fonte, hashFn: sha256 });

  // Estabelecimento do aparelho: o já fixado nele, ou o da obra (vínculo do
  // ARCD). Obra sem vínculo = sem estabelecimento (as batidas esperam no
  // aparelho; nunca se usa a obra como estabelecimento).
  const estabelecimentoDoAparelho = async dispositivo => {
    let id = dispositivo.estabelecimento_id || null;
    if (!id) {
      const { data, error } = await db.from("ponto_estabelecimento_obras").select("estabelecimento_id")
        .eq("company_id", company).eq("obra_id", dispositivo.obra_id).maybeSingle();
      if (error) throw error;
      id = data?.estabelecimento_id || null;
    }
    if (!id) return null;
    const { data: e, error } = await db.from("ponto_estabelecimentos").select("*").eq("company_id", company).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!e) return null;
    // O comprovante na tela identifica o empregador. CNPJ é dado público da
    // empresa; CPF de empregador pessoa física não sai da base (só o nome).
    const cnpj = e.tipo_inscricao === "cnpj" ? { tipoInscricao: "cnpj", numeroInscricao: e.numero_inscricao || null } : {};
    return { id: e.id, nome: e.nome, ativo: e.ativo, timezone: e.timezone, ...cnpj };
  };

  const doUsuario = async (body, papeis) => {
    const usuario = await autenticarUsuario(body);
    if (!usuario) return { falha: erro(401, "Sessão inválida.") };
    if (!papeis.has(usuario.role)) return { falha: erro(403, "Seu perfil não pode gerenciar o ponto eletrônico.") };
    return { usuario };
  };

  const doAparelho = async (headers, body) => {
    const bruto = texto(headers?.authorization).replace(/^Bearer\s+/i, "") || texto(body?.tokenAparelho);
    if (!bruto) return { falha: erro(401, "Aparelho não identificado.", { code: "APARELHO_SEM_TOKEN" }) };
    const { data, error } = await db.from("ponto_dispositivos").select("*").eq("company_id", company).eq("token_hash", sha256(bruto)).maybeSingle();
    if (error) throw error;
    if (!data) return { falha: erro(401, "Aparelho não reconhecido. Pareie de novo pelo ARCD.", { code: "APARELHO_DESCONHECIDO" }) };
    if (data.status !== "ativo") return { falha: erro(403, "Este aparelho foi desativado no ARCD.", { code: "APARELHO_REVOGADO" }) };
    return { dispositivo: data };
  };

  // Regras de negócio da apropriação vêm do banco como exceção: viram 400/409
  // com a mensagem; qualquer outro erro sobe.
  const erroDeApropriacao = error => {
    const m = String(error?.message || "");
    if (/alterada por outra pessoa/.test(m)) return erro(409, m);
    if (/sobrepõe|motivo|não encontrada|cancelada|outro funcionário/.test(m)) return erro(400, m);
    throw error;
  };

  // Evento/marcação para foto: formato 2 (event_id) ou legado (id).
  const localizarParaFoto = async id => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const atual = await arp.localizarEvento(id);
    if (atual) return { id: atual.event_id, obra_id: atual.obra_id, marcado_em: atual.marcado_em, foto_sha256: atual.foto_sha256, dispositivo_id: atual.dispositivo_id };
    const { data, error } = await db.from("ponto_marcacoes").select("id,obra_id,marcado_em,foto_sha256,dispositivo_id")
      .eq("company_id", company).eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  };

  const acoes = {
    // ---------------- ARCD (usuário) ----------------
    async "ponto-codigo-pareamento"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const obraId = texto(body.obraId), nome = texto(body.nome) || "Aparelho da obra";
      const dados = await lerDados();
      if (!(dados?.obras || []).some(o => String(o.id) === obraId)) return erro(400, "Obra não encontrada.");
      const codigo = gerarCodigoPareamento();
      const expiraEm = new Date(agora().getTime() + VALIDADE_CODIGO_MS).toISOString();
      const { error } = await db.from("ponto_pareamentos").insert({
        company_id: company, codigo_hash: sha256(codigo), obra_id: obraId, nome, expira_em: expiraEm, criado_por: String(usuario.id),
      });
      if (error) throw error;
      return ok({ codigo, expiraEm, obraId, nome });
    },

    async "ponto-dispositivos"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      let consulta = db.from("ponto_dispositivos").select("*").eq("company_id", company);
      if (texto(body.obraId)) consulta = consulta.eq("obra_id", texto(body.obraId));
      const { data, error } = await consulta.order("criado_em", { ascending: false });
      if (error) throw error;
      return ok({ dispositivos: (data || []).map(linhaDispositivo), servidorMs: agora().getTime() });
    },

    async "ponto-dispositivo-revogar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const { error } = await db.from("ponto_dispositivos")
        .update({ status: "revogado", revogado_por: String(usuario.id), revogado_em: agora().toISOString() })
        .eq("company_id", company).eq("id", texto(body.dispositivoId));
      if (error) throw error;
      return ok({ revogado: true });
    },

    async "ponto-comprovantes-individuais"({ body }) {
      try { return await comprovantesIndividuais({ companyId: company, body, servicos: await lerServicosAssinatura() }); }
      catch { return erro(403, "Acesso individual indisponível. Solicite orientação ao RH."); }
    },

    async "ponto-fiscal-automacao"({ body, headers }) {
      if (!autorizarAutomacao(headers, lerSegredoAutomacao())) return erro(403, "Automação não autorizada.");
      try {
        const dados = body.operacao === "emitir" ? await lerDadosPainel() : {};
        return await executarAutomacaoFiscal({ db, companyId: company, body, config: await lerConfigFiscal(),
          agora: agora().toISOString(), dadosPonto: { employees: dados?.employees || [] }, servicos: await lerServicosAssinatura() });
      } catch (error) {
        if (error instanceof ErroFiscal) return erro(422, "Emissão automática pendente de configuração ou conferência.", { codigo: error.codigo });
        return erro(503, "Emissão automática temporariamente indisponível.");
      }
    },

    async "ponto-comprovantes-gestao"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      if (!podeAcessarAba(usuario, "ponto_app") || (usuario.role !== "admin" && usuario.obraId)) return erro(403, "Acesso restrito ao RH com acesso global.");
      if (!["situacao", "acesso", "revogar", "contato"].includes(body.operacao)) return erro(400, "Operação inválida.");
      try {
        const servicos = await lerServicosAssinatura();
        if (!servicos?.recibos) return erro(422, "O cofre privado de comprovantes ainda não está configurado.");
        const payload = { companyId: company };
        if (body.operacao !== "situacao") {
          const dados = await lerDadosPainel();
          if (!dados?.employees?.some(e => String(e.id) === body.employeeId)) return erro(404, "Funcionário não encontrado.");
          payload.employeeId = body.employeeId;
          if (body.operacao === "contato") {
            if (body.confirmado !== true || !/^55[1-9][0-9]{9,10}$/.test(body.telefone || "")) return erro(400, "Confira e confirme o número com DDI e DDD.");
            payload.telefone = body.telefone; payload.responsavel = String(usuario.id);
          }
        }
        return ok(await servicos.recibos(body.operacao, payload));
      } catch { return erro(422, "Não foi possível acessar o cofre. Nenhum pagamento ou batida foi alterado."); }
    },

    async "ponto-fiscal"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      if (!podeAcessarAba(usuario, "ponto_app")) return erro(403, "Sem acesso à aba Ponto eletrônico.");
      const dados = await lerDadosPainel();
      let configFiscal, servicosFiscais;
      try { configFiscal = await lerConfigFiscal(); servicosFiscais = await lerServicosAssinatura(); }
      catch (error) {
        if (error instanceof ErroFiscal) return erro(422, "A configuração fiscal precisa ser conferida pelo administrador.", { codigo: error.codigo });
        throw error;
      }
      return consultarDocumentosFiscais({
        db, companyId: company, usuario, body, tipo: texto(body.tipo),
        config: configFiscal, agora: agora().toISOString(),
        servicosAssinatura: servicosFiscais,
        dadosPonto: { employees: dados?.employees || [], attendance: dados?.attendance || {},
          attendanceLocks: dados?.attendanceLocks, changeLog: dados?.changeLog, obras: dados?.obras,
          config: { paymentHolidays: dados?.config?.paymentHolidays } },
      });
    },

    async "ponto-marcacoes"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const de = texto(body.de) || new Date(agora().getTime() - 86_400_000).toISOString();
      const ate = texto(body.ate) || agora().toISOString();
      let consulta = db.from("ponto_marcacoes").select("*").eq("company_id", company).gte("marcado_em", de).lte("marcado_em", ate);
      if (texto(body.obraId)) consulta = consulta.eq("obra_id", texto(body.obraId));
      if (texto(body.employeeId)) consulta = consulta.eq("employee_id", texto(body.employeeId));
      const { data, error } = await consulta.order("marcado_em", { ascending: false }).limit(2000);
      if (error) throw error;
      const atuais = await arp.consultar({ obraId: body.obraId, de, ate, employeeId: body.employeeId });
      const marcacoes = [...atuais.map(linhaEvento), ...(data || []).map(linhaMarcacao)]
        .sort((a, b) => String(b.marcadoEm).localeCompare(String(a.marcadoEm)));
      return ok({ marcacoes, servidorMs: agora().getTime() });
    },

    async "ponto-banco-horas"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      if (!podeAcessarAba(usuario, "ponto_app")) return erro(403, "Sem acesso à aba Ponto eletrônico.");
      let allowedEmployeeIds = null;
      if (usuario.role !== "admin" && texto(usuario.obraId)) {
        const dados = await lerDadosPainel();
        // A mesma população autorizada na leitura do cadastro: lotação ou
        // ponto histórico na obra. Depois de escolher os funcionários, não
        // cortar suas batidas por obra — a jornada pode atravessar obras.
        const projetados = projectDataForUser({
          employees: dados?.employees, attendance: dados?.attendance,
          changeLog: dados?.changeLog, obras: dados?.obras,
        }, usuario);
        allowedEmployeeIds = (projetados.employees || []).map(employee => texto(employee.id)).filter(Boolean);
      }
      return consultarBancoHoras({
        db, company, de: texto(body.de), ate: texto(body.ate),
        employeeId: texto(body.employeeId), allowedEmployeeIds, consultadoEm: agora().toISOString(),
      });
    },

    async "ponto-equipe-obras"({ body }) {
      const { usuario, falha } = await doUsuario(body, new Set(["admin", "rh", "engenheiro", "engenheiro_auditor"]));
      if (falha) return falha;
      if (usuario.role !== "admin" && Array.isArray(usuario.accessTabs) && !usuario.accessTabs.includes("equipe_obras")) return erro(403, "Sem acesso à aba Equipe nas Obras.");
      return ok(await consultarEquipeObras({ db, company, usuario, dados: await lerDadosPainel(), agora: agora().getTime(), fotosPonto }));
    },

    async "ponto-foto-url"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const m = await localizarParaFoto(texto(body.marcacaoId));
      if (!m?.foto_sha256) return erro(404, "Marcação sem foto.");
      if (usuario.role !== "admin" && texto(usuario.obraId) && String(m.obra_id) !== texto(usuario.obraId)) return erro(403, "Sem acesso à foto desta obra.");
      try {
        const foto = await fotosPonto.url(caminhoFotoMarcacao(m.obra_id, m.marcado_em, m.id));
        return foto ? ok(foto) : erro(404, "A foto ainda não chegou do aparelho.");
      } catch {
        return erro(503, "Não foi possível abrir a foto. Confira a conexão do OneDrive e tente novamente.", { code: "PONTO_FOTO_INDISPONIVEL" });
      }
    },

    async "ponto-responsavel-pin"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const pin = texto(body.pin);
      if (!/^\d{4,8}$/.test(pin)) return erro(400, "O PIN do app deve ter de 4 a 8 números.");
      const userId = texto(body.userId) || String(usuario.id);
      const dados = await lerDados();
      const alvo = (dados?.usuarios || []).find(u => String(u.id) === userId && u.active !== false);
      if (!alvo) return erro(400, "Usuário não encontrado.");
      const salt = crypto.randomBytes(16).toString("hex");
      const obras = Array.isArray(body.obras) ? body.obras.map(String) : [];
      const { error } = await db.from("ponto_responsaveis").upsert({
        company_id: company, user_id: userId, nome: String(alvo.nome || alvo.email || "Responsável"),
        pin_hash: hashPin(pin, salt), pin_salt: salt, pin_iteracoes: PIN_ITERACOES, obras, ativo: true,
        atualizado_por: String(usuario.id), atualizado_em: agora().toISOString(),
      }, { onConflict: "company_id,user_id" });
      if (error) throw error;
      return ok({ salvo: true, userId, obras });
    },

    async "ponto-responsaveis"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const { data, error } = await db.from("ponto_responsaveis").select("user_id,nome,obras,ativo,atualizado_em").eq("company_id", company);
      if (error) throw error;
      return ok({ responsaveis: (data || []).map(r => ({ userId: r.user_id, nome: r.nome, obras: r.obras || [], ativo: r.ativo, atualizadoEm: r.atualizado_em })) });
    },

    async "ponto-biometria-status"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const { data, error } = await db.from("ponto_biometrias").select("employee_id,criado_em,qualidade,cadastrado_por")
        .eq("company_id", company).order("criado_em", { ascending: false });
      if (error) throw error;
      const ultima = new Map();
      (data || []).forEach(b => { if (!ultima.has(b.employee_id)) ultima.set(b.employee_id, b); });
      return ok({ biometrias: [...ultima.values()].map(b => ({ employeeId: b.employee_id, cadastradaEm: b.criado_em, qualidade: b.qualidade, cadastradoPor: b.cadastrado_por })) });
    },

    async "ponto-biometria-excluir"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      // Direito do titular (LGPD) / desligamento: biometria pode ser apagada.
      // As marcações já feitas permanecem (registro legal).
      const { error } = await db.from("ponto_biometrias").delete().eq("company_id", company).eq("employee_id", texto(body.employeeId));
      if (error) throw error;
      return ok({ excluida: true });
    },

    // ---------------- estabelecimento fiscal ----------------
    async "ponto-estabelecimentos"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const [{ data: ests, error: e1 }, { data: vinc, error: e2 }, { data: conts, error: e3 }] = await Promise.all([
        db.from("ponto_estabelecimentos").select("*").eq("company_id", company).order("nome", { ascending: true }),
        db.from("ponto_estabelecimento_obras").select("obra_id,estabelecimento_id").eq("company_id", company),
        db.from("ponto_arp_contadores").select("estabelecimento_id,ultimo_nsr").eq("company_id", company),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      if (e3) throw e3;
      const lista = (ests || []).map(e => {
        const obras = (vinc || []).filter(v => v.estabelecimento_id === e.id).map(v => v.obra_id);
        const l = linhaEstabelecimento(e, obras);
        return { ...l, ultimoNsr: Number((conts || []).find(c => c.estabelecimento_id === e.id)?.ultimo_nsr || 0), pendencias: pendenciasFiscais(l) };
      });
      return ok({ estabelecimentos: lista, repP: situacaoRepP() });
    },

    async "ponto-estabelecimento-salvar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      const v = validarEstabelecimento(body.estabelecimento || {});
      if (!v.ok) return erro(400, v.erros.join("; "));
      const e = v.estabelecimento;
      const linha = {
        nome: e.nome, tipo_inscricao: e.tipoInscricao, numero_inscricao: e.numeroInscricao,
        cno: e.cno, caepf: e.caepf, cei: e.cei, timezone: e.timezone, ativo: e.ativo,
      };
      // Rolling upgrade: a 023 habilita o contexto fiscal na mesma transacao.
      // Esquema anterior continua sem prova de historico e nunca e liberado pela flag antiga.
      if (e.id) {
        const { data: existente, error: leitura } = await db.from("ponto_estabelecimentos").select("id").eq("company_id", company).eq("id", e.id).maybeSingle();
        if (leitura) throw leitura;
        if (!existente) return erro(404, "Estabelecimento não encontrado.");
      }
      const fiscal = await db.rpc("ponto_fiscal_salvar_estabelecimento", {
        p_company: company, p_id: e.id || crypto.randomUUID(), p_dados: linha,
        p_ator: { ...atorFiscal(usuario), local: texto((await lerConfigFiscal())?.localPrestacao) },
      });
      if (!fiscal.error) return ok({ estabelecimento: linhaEstabelecimento(fiscal.data[0]) });
      if (!/42883|PGRST202/.test(String(fiscal.error.code || ""))) throw fiscal.error;
      if (e.id) {
        const { data, error } = await db.from("ponto_estabelecimentos")
          .update({ ...linha, atualizado_por: String(usuario.id), atualizado_em: agora().toISOString() })
          .eq("company_id", company).eq("id", e.id).select("*");
        if (error) throw error;
        if (!data?.length) return erro(404, "Estabelecimento não encontrado.");
        return ok({ estabelecimento: linhaEstabelecimento(data[0]) });
      }
      const id = crypto.randomUUID();
      const { error } = await db.from("ponto_estabelecimentos").insert({ company_id: company, id, ...linha, criado_por: String(usuario.id) });
      if (error) throw error;
      return ok({ estabelecimento: linhaEstabelecimento({ id, ...linha }) });
    },

    // Liga (ou desliga, com estabelecimentoId vazio) uma obra a um
    // estabelecimento. Aparelho que já gravou registro num estabelecimento
    // fica nele: trocar a obra de estabelecimento depois disso exige parear
    // os aparelhos de novo.
    async "ponto-estabelecimento-vincular-obra"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      const obraId = texto(body.obraId), estabId = texto(body.estabelecimentoId) || null;
      const dados = await lerDados();
      if (!(dados?.obras || []).some(o => String(o.id) === obraId)) return erro(400, "Obra não encontrada.");
      const { data: fixos, error: eF } = await db.from("ponto_dispositivos").select("id,estabelecimento_id")
        .eq("company_id", company).eq("obra_id", obraId);
      if (eF) throw eF;
      if ((fixos || []).some(d => d.estabelecimento_id && d.estabelecimento_id !== estabId)) {
        return erro(409, "Esta obra já tem aparelho com registros em outro estabelecimento. Pareie os aparelhos de novo antes de trocar.");
      }
      const historico = await db.rpc("ponto_fiscal_vincular_obra", {
        p_company: company, p_obra: obraId, p_estab: estabId, p_ator: atorFiscal(usuario),
      });
      if (!historico.error) return ok({ obraId, estabelecimentoId: estabId });
      if (!/42883|PGRST202/.test(String(historico.error.code || ""))) throw historico.error;
      if (!estabId) {
        const { error } = await db.from("ponto_estabelecimento_obras").delete().eq("company_id", company).eq("obra_id", obraId);
        if (error) throw error;
        return ok({ obraId, estabelecimentoId: null });
      }
      const { error } = await db.from("ponto_estabelecimento_obras").upsert(
        { company_id: company, obra_id: obraId, estabelecimento_id: estabId, vinculado_por: String(usuario.id), vinculado_em: agora().toISOString() },
        { onConflict: "company_id,obra_id" });
      if (error) throw error;
      return ok({ obraId, estabelecimentoId: estabId });
    },

    // ---------------- apropriação da jornada (fora da ARP) ----------------
    // A batida guarda a obra de CAPTURA e não muda. A apropriação diz a qual
    // obra cada intervalo de trabalho é atribuído (pode haver várias no dia).
    async "ponto-apropriacao-propor"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const employeeId = texto(body.employeeId), dia = texto(body.data);
      if (!employeeId || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return erro(400, "Informe o funcionário e o dia (AAAA-MM-DD).");
      const { de, ate } = intervaloDoDia(dia);
      const { data: eventos, error } = await db.from("ponto_eventos").select("event_id,employee_id,marcado_em,obra_id,tipo_registro,dispositivo_id,payload")
        .eq("company_id", company).eq("employee_id", employeeId).eq("tipo_registro", "ponto").gte("marcado_em", de).lte("marcado_em", ate)
        .order("marcado_em", { ascending: true });
      if (error) throw error;
      const marcacoes = (eventos || []).map(e => ({ eventId: e.event_id, employeeId:e.employee_id,marcadoEm: e.marcado_em, obraCapturaId: e.obra_id, dispositivoId: e.dispositivo_id,
        tipoEvento:e.payload?.versaoJornada===1?e.payload.tipoEvento:null }));
      return ok({ employeeId, data: dia, marcacoes, ...proporApropriacoes(marcacoes) });
    },

    async "ponto-apropriacoes"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      let q = db.from("ponto_apropriacoes").select("*").eq("company_id", company);
      if (texto(body.employeeId)) q = q.eq("employee_id", texto(body.employeeId));
      if (texto(body.obraId)) q = q.eq("obra_apropriada_id", texto(body.obraId));
      if (texto(body.de)) q = q.gte("data", texto(body.de));
      if (texto(body.ate)) q = q.lte("data", texto(body.ate));
      const { data, error } = await q.order("inicio", { ascending: true }).limit(2000);
      if (error) throw error;
      return ok({ apropriacoes: (data || []).map(a => ({
        id: a.id, employeeId: a.employee_id, data: a.data, inicio: a.inicio, fim: a.fim, obraApropriadaId: a.obra_apropriada_id,
        origem: a.origem, status: a.status, motivo: a.motivo, responsavelId: a.responsavel_id, version: a.version, atualizadoEm: a.atualizado_em,
      })) });
    },

    async "ponto-apropriacao-salvar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const a = body.apropriacao || {};
      const v = validarApropriacao(a);
      if (!v.ok) return erro(400, v.erros.join("; "));
      const dados = await lerDados();
      if (!(dados?.obras || []).some(o => String(o.id) === texto(a.obraApropriadaId))) return erro(400, "Obra apropriada não encontrada.");
      if (!(dados?.employees || []).some(e => String(e.id) === texto(a.employeeId))) return erro(400, "Funcionário não encontrado.");
      const { data, error } = await db.rpc("ponto_apropriacao_salvar", {
        p_company_id: company, p_id: texto(a.id) || null, p_employee_id: texto(a.employeeId), p_data: texto(a.data),
        p_inicio: a.inicio, p_fim: a.fim, p_obra_apropriada_id: texto(a.obraApropriadaId), p_origem: a.origem || "manual",
        p_responsavel_id: String(usuario.id), p_motivo: texto(a.motivo), p_versao_esperada: a.id ? Number(a.version) : null,
      });
      if (error) return erroDeApropriacao(error);
      return ok({ id: data[0].id, version: data[0].version });
    },

    async "ponto-apropriacao-cancelar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_GESTAO);
      if (falha) return falha;
      const { data, error } = await db.rpc("ponto_apropriacao_cancelar", {
        p_company_id: company, p_id: texto(body.id), p_responsavel_id: String(usuario.id), p_motivo: texto(body.motivo), p_versao_esperada: Number(body.version),
      });
      if (error) return erroDeApropriacao(error);
      return ok({ id: data[0].id, version: data[0].version });
    },

    async "ponto-apropriacao-auditoria"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const { data, error } = await db.from("ponto_apropriacoes_auditoria").select("*").eq("company_id", company).eq("apropriacao_id", texto(body.id))
        .order("em", { ascending: true });
      if (error) throw error;
      return ok({ auditoria: (data || []).map(r => ({ acao: r.acao, antes: r.antes, depois: r.depois, responsavelId: r.responsavel_id, motivo: r.motivo, em: r.em })) });
    },

    async "ponto-operacao-monitor"({ body, headers }) {
      let config;
      try { config = await lerConfigOperacao(); } catch { return erro(503, "Monitor operacional sem configuração válida."); }
      const resultado=await tratarOperacaoMonitor({db,companyId:company,body,headers,config,
        agoraMs:()=>agora().getTime(),lerServicos:lerServicosAssinatura});
      if(body.operacao==="ajustar-relogio"&&resultado.status===200)fonte.limparCache();
      return resultado;
    },

    async "ponto-historico-fiscal-ativar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      if (usuario.role !== "admin" || !podeAcessarAba(usuario, "ponto_app") || usuario.obraId) return erro(403, "Ativação restrita ao administrador global.");
      const dados = await lerDadosPainel();
      if (!Array.isArray(dados?.employees)) return erro(422, "Cadastro completo de trabalhadores indisponível.");
      const { data, error } = await db.rpc("ponto_fiscal_ativar", { p_company: company, p_ator: atorFiscal(usuario), p_empregados: empregadosFiscais(dados) });
      if (error) throw error;
      return ok({ ativacao: data, envioLiberado: false, preservaHistoricoAnterior: true });
    },

    async "ponto-historico-fiscal-observar"({ body }) {
      const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
      if (falha) return falha;
      if (usuario.role !== "admin" || usuario.obraId || !podeAcessarAba(usuario, "ponto_app")) return erro(403, "Operação restrita ao administrador do registrador.");
      if (![4, 6].includes(body.tipoRegistro) || !/^[a-f0-9-]{36}$/i.test(texto(body.estabelecimentoId))
        || !/^[a-f0-9-]{36}$/i.test(texto(body.operacaoId))) return erro(400, "Observação fiscal inválida.");
      const { data, error } = await db.rpc("ponto_fiscal_observar", {
        p_company: company, p_estab: body.estabelecimentoId, p_tipo: body.tipoRegistro,
        p_dados: body.tipoRegistro === 4 ? { antes: body.antes, depois: body.depois } : { evento: body.evento },
        p_chave: body.operacaoId, p_ator: atorFiscal(usuario),
      });
      if (error) return erro(422, "Não foi possível registrar a observação. Confira os dados e a identificação do responsável.");
      return ok({ registroFiscal: data });
    },

    // ---------------- fonte de hora ----------------
    async "ponto-tempo-status"({ body }) {
      const { falha } = await doUsuario(body, PAPEIS_CONSULTA);
      if (falha) return falha;
      const { data, error } = await db.from("ponto_tempo_verificacoes").select("*").order("verificado_em", { ascending: false }).limit(10);
      if (error) throw error;
      return ok({ tempo: await fonte.evidencia(), verificacoes: data || [] });
    },

    // Mede o relógio do servidor contra o NTP.br (HLB). Chamada pela rotina
    // agendada (cron) ou por admin. Só grava a medição - não ajusta relógio.
    async "ponto-tempo-verificar"({ body, cron }) {
      if (!cron) {
        const { usuario, falha } = await doUsuario(body, PAPEIS_FISCAL);
        if (falha) return falha;
        if (usuario.role !== "admin") return erro(403, "Só o administrador verifica a hora manualmente.");
      }
      if (!verificarHoraNtp) return erro(501, "Verificação de hora não configurada neste servidor.");
      const v = await verificarHoraNtp();
      const { error } = await db.from("ponto_tempo_verificacoes").insert({
        fonte: "ntp", servidor: texto(v.servidor).slice(0, 200), verificado_em: v.verificadoEm,
        offset_ms: v.ok ? v.offsetMs : null, atraso_ms: v.ok ? v.atrasoMs : null, incerteza_ms: v.ok ? v.incertezaMs : null,
        estrato: v.ok ? v.estrato : null, ok: !!v.ok, erro: v.erro ? texto(v.erro).slice(0, 500) : null,
      });
      if (error) throw error;
      fonte.limparCache();
      return ok({ verificacao: v, tempo: await fonte.evidencia() });
    },

    // ---------------- aparelho da obra ----------------
    async "ponto-coletor-conectividade"({ body, headers }) {
      const { dispositivo, falha } = await doAparelho(headers, body);
      if (falha) return falha;
      if (!/^[a-f0-9-]{36}$/i.test(texto(body.desafio))) return erro(400, "Desafio de conexão inválido.");
      if (dispositivo.estabelecimento_id) {
        const { error } = await db.rpc("ponto_fiscal_disponibilidade", {
          p_company: company, p_estab: dispositivo.estabelecimento_id, p_disponivel: true,
          p_ator: { id: "coletor:" + dispositivo.id }, p_chave: "conexao:" + body.desafio,
        });
        // A ausência da migration não altera uma batida nem finge histórico completo.
        if (error && !/42883|PGRST202/.test(String(error.code || ""))) throw error;
      }
      return ok({ conectado: true, desafio: body.desafio, dispositivoId: dispositivo.id });
    },

    async "ponto-parear"({ body }) {
      const codigo = texto(body.codigo).replace(/\D/g, "");
      if (codigo.length !== 8) return erro(400, "O código tem 8 números.");
      const { data: par, error } = await db.from("ponto_pareamentos").select("*")
        .eq("company_id", company).eq("codigo_hash", sha256(codigo)).maybeSingle();
      if (error) throw error;
      if (!par || par.usado_em) return erro(400, "Código inválido ou já usado. Gere outro no ARCD.", { code: "CODIGO_INVALIDO" });
      if (new Date(par.expira_em).getTime() < agora().getTime()) return erro(400, "Código expirado. Gere outro no ARCD.", { code: "CODIGO_EXPIRADO" });
      const token = gerarTokenAparelho();
      const id = crypto.randomUUID();
      // Consome o código ANTES de criar o aparelho, com a condição de ainda
      // não ter sido usado: dois aparelhos com o mesmo código ao mesmo tempo
      // - só um consegue a linha de volta.
      const { data: consumido, error: errUso } = await db.from("ponto_pareamentos")
        .update({ usado_em: agora().toISOString(), dispositivo_id: id })
        .eq("company_id", company).eq("codigo_hash", sha256(codigo)).is("usado_em", null)
        .select("codigo_hash");
      if (errUso) throw errUso;
      if (!consumido?.length) return erro(400, "Código inválido ou já usado. Gere outro no ARCD.", { code: "CODIGO_INVALIDO" });
      const estab = await estabelecimentoDoAparelho({ obra_id: par.obra_id });
      const { error: errIns } = await db.from("ponto_dispositivos").insert({
        company_id: company, id, obra_id: par.obra_id, nome: par.nome, token_hash: sha256(token),
        ...(estab ? { estabelecimento_id: estab.id } : {}),
        status: "ativo", ultimo_nsr: 0, ultimo_hash: HASH_INICIAL,
        app_versao: limparVersao(body.appVersao), aparelho: limparAparelho(body.aparelho),
        criado_por: par.criado_por, ultimo_contato_em: agora().toISOString(),
      });
      if (errIns) throw errIns;
      const dados = await lerDados();
      const obra = (dados?.obras || []).find(o => String(o.id) === String(par.obra_id));
      return ok({ dispositivoId: id, token, obra: { id: par.obra_id, nome: obra?.name || "" }, estabelecimento: estab, nome: par.nome, servidorMs: agora().getTime() });
    },

    async "ponto-sincronizar"({ body, headers }) {
      const { dispositivo, falha } = await doAparelho(headers, body);
      if (falha) return falha;
      const dados = await lerDados();
      // obra_id do aparelho = obra de CAPTURA (onde as batidas acontecem).
      const obraId = dispositivo.obra_id;
      // Funcionário é GLOBAL: o aparelho recebe TODOS os ativos da empresa, não
      // só os lotados nesta obra - quem muda de obra no dia bate em qualquer uma.
      const funcionarios = funcionariosAtivos(dados?.employees, dataLocal(agora())).map(f => ({ ...f,
        lotacaoObraNome: String((dados?.obras || []).find(o => String(o.id) === f.lotacaoObraId)?.name || ""),
      }));
      const ids = new Set(funcionarios.map(f => f.id));
      // Compatibilidade de motores: APKs novos declaram o motor facial que
      // conseguem usar. APKs antigos não enviam o campo e continuam recebendo
      // somente MobileFaceNet-192.
      const modeloSolicitado = texto(body.modeloFacial).slice(0, 80);
      const modeloFacial = /^[A-Za-z0-9._-]{3,80}$/.test(modeloSolicitado) ? modeloSolicitado : MODELO_FACIAL_LEGADO;
      const [{ data: metas, error: errBio }, { data: resps, error: errResp }] = await Promise.all([
        db.from("ponto_biometrias").select("id,employee_id,modelo,criado_em").eq("company_id", company).order("criado_em", { ascending: false }),
        db.from("ponto_responsaveis").select("user_id,nome,pin_hash,pin_salt,pin_iteracoes,obras,ativo").eq("company_id", company).eq("ativo", true),
      ]);
      if (errBio) throw errBio;
      if (errResp) throw errResp;
      // Uma biometria vigente por funcionário E por motor. Recadastrar no
      // FaceNet-512 não invalida o template legado enquanto houver APK antigo.
      const vigentes = new Map();
      (metas || []).forEach(b => {
        if (ids.has(b.employee_id) && b.modelo === modeloFacial && !vigentes.has(b.employee_id)) vigentes.set(b.employee_id, b);
      });
      // A assinatura inclui o motor para que trocar de APK force atualização
      // mesmo se os ids dos templates coincidiram por acaso.
      const biometriasAssinatura = sha256(`${modeloFacial}|${[...vigentes.values()].map(b => `${b.employee_id}:${b.id}`).sort().join("|")}`);
      let biometrias = null;
      if (texto(body.biometriasAssinatura) !== biometriasAssinatura) {
        const idsBio = [...vigentes.values()].map(b => b.id);
        const { data: vetores, error: errVet } = idsBio.length
          ? await db.from("ponto_biometrias").select("id,employee_id,modelo,vetor,criado_em").eq("company_id", company).in("id", idsBio)
          : { data: [], error: null };
        if (errVet) throw errVet;
        biometrias = (vetores || []).map(b => ({ employeeId: b.employee_id, modelo: b.modelo, vetor: b.vetor, cadastradaEm: b.criado_em }))
          .sort((a, b) => String(a.employeeId).localeCompare(String(b.employeeId)));
      }
      const update = { ultimo_contato_em: agora().toISOString() };
      if (limparVersao(body.appVersao)) update.app_versao = limparVersao(body.appVersao);
      if (body.gps && Number.isFinite(Number(body.gps.lat)) && Number.isFinite(Number(body.gps.lng))) update.ultimo_gps = { lat: Number(body.gps.lat), lng: Number(body.gps.lng), precisao: Number(body.gps.precisao) || null, em: agora().toISOString() };
      // Identificação e fila vivem no mesmo jsonb: uma não apaga a outra.
      const identificacao = limparAparelho(body.aparelho), fila = limparFila(body.fila, agora());
      if (Object.keys(identificacao).length || fila) {
        const anterior = dispositivo.aparelho || {};
        const filaFinal = fila || anterior.fila;
        update.aparelho = { ...(Object.keys(identificacao).length ? identificacao : limparAparelho(anterior)), ...(filaFinal ? { fila: filaFinal } : {}) };
      }
      const { error: errUp } = await db.from("ponto_dispositivos").update(update).eq("company_id", company).eq("id", dispositivo.id);
      if (errUp) throw errUp;
      const obra = (dados?.obras || []).find(o => String(o.id) === String(obraId));
      const estabelecimento = await estabelecimentoDoAparelho(dispositivo);
      const tempo = await fonte.evidencia();
      return ok({
        servidorMs: tempo.serverTimeMs,
        tempo,
        repP: situacaoRepP(),
        estabelecimento,
        // Topo da cadeia LOCAL já recebida (formato 2) e, para apps antigos, a do formato 1.
        cadeiaLocal: { ultimaSequencia: Number(dispositivo.ultima_sequencia_local || 0), ultimoHash: dispositivo.ultimo_hash_local || HASH_INICIAL },
        dispositivo: { id: dispositivo.id, nome: dispositivo.nome, obraId, ultimoNsr: Number(dispositivo.ultimo_nsr || 0), ultimoHash: dispositivo.ultimo_hash || HASH_INICIAL },
        obra: { id: obraId, nome: obra?.name || "" },
        funcionarios,
        terceirizados: terceirizadosDaObra(dados?.terceirizados, obraId),
        // null = conjunto igual ao que o aparelho já tem (mesma assinatura).
        modeloFacial, biometrias, biometriasAssinatura,
        responsaveis: (resps || [])
          .filter(r => !(r.obras || []).length || (r.obras || []).map(String).includes(String(obraId)))
          .map(r => ({ userId: r.user_id, nome: r.nome, pinHash: r.pin_hash, pinSalt: r.pin_salt, pinIteracoes: r.pin_iteracoes })),
      });
    },

    async "ponto-enviar-marcacoes"({ body, headers }) {
      const { dispositivo, falha } = await doAparelho(headers, body);
      if (falha) return falha;
      // Formato 2: { eventos } -> ARP. Resposta POR EVENTO (eventId -> nsr ->
      // fiscalHash); nada de confirmar lote por "último NSR".
      if (Array.isArray(body.eventos)) {
        const { resultados, hora } = await arp.registrarEventos({ dispositivo, eventos: body.eventos });
        if (resultados.some(r => r.status === "dispositivo_revogado")) return erro(403, "Este aparelho foi desativado no ARCD.", { code: "APARELHO_REVOGADO" });
        const { data: d, error: errD } = await db.from("ponto_dispositivos").select("ultima_sequencia_local,ultimo_hash_local")
          .eq("company_id", company).eq("id", dispositivo.id).maybeSingle();
        if (errD) throw errD;
        return ok({
          resultados,
          integracao: await integrar(body.eventos),
          cadeiaLocal: { ultimaSequencia: Number(d?.ultima_sequencia_local || 0), ultimoHash: d?.ultimo_hash_local || HASH_INICIAL },
          servidorMs: hora.serverTimeMs, tempo: hora,
        });
      }
      // ---- formato 1 (LEGADO) ----
      const lote = Array.isArray(body.marcacoes) ? body.marcacoes.slice(0, MAX_MARCACOES_POR_LOTE) : [];
      if (!lote.length) return ok({ aceitas: 0, ultimoNsr: Number(dispositivo.ultimo_nsr || 0), ultimoHash: dispositivo.ultimo_hash, erro: null, servidorMs: agora().getTime() });
      const doAparelhoCerto = lote.filter(m => texto(m.dispositivoId).toLowerCase() === String(dispositivo.id).toLowerCase());
      if (doAparelhoCerto.length !== lote.length) return erro(400, "Lote contém marcação de outro aparelho.");
      for (const m of lote) {
        const v = validarMarcacao(m);
        if (!v.ok) return erro(400, `Marcação NSR ${m.nsr} inválida: ${v.erros.join("; ")}`, { nsrComErro: Number(m.nsr) || null });
      }
      const cadeia = await verificarCadeia(lote, { nsr: dispositivo.ultimo_nsr, hash: dispositivo.ultimo_hash }, sha256);
      let resultado = { aceitas: 0, ultimo_nsr: dispositivo.ultimo_nsr, ultimo_hash: dispositivo.ultimo_hash, erro: null };
      if (cadeia.aceitas.length) {
        const { data, error } = await db.rpc("ponto_registrar_marcacoes", {
          p_company_id: company, p_dispositivo_id: dispositivo.id,
          p_marcacoes: cadeia.aceitas.map(m => ({ ...m, extra: { recebidoPor: "api/data", divergenciaMs: Number(m.divergenciaMs) || null } })),
        });
        if (error) throw error;
        resultado = Array.isArray(data) ? data[0] : data;
      }
      return ok({
        integracao: await integrar(lote),
        aceitas: Number(resultado.aceitas || 0), ultimoNsr: Number(resultado.ultimo_nsr || 0), ultimoHash: resultado.ultimo_hash,
        erro: cadeia.erro || resultado.erro || null, nsrComErro: cadeia.nsrComErro, servidorMs: agora().getTime(),
      });
    },

    async "ponto-enviar-foto"({ body, headers }) {
      const { dispositivo, falha } = await doAparelho(headers, body);
      if (falha) return falha;
      const foto = decodificarFoto(body.foto);
      if (!foto || foto.invalida) return erro(400, foto?.invalida || "Foto ausente.");
      const m = await localizarParaFoto(texto(body.marcacaoId));
      if (!m || String(m.dispositivo_id) !== String(dispositivo.id)) return erro(404, "Marcação não encontrada neste aparelho.");
      // A foto precisa ser exatamente a que foi registrada na marcação (o hash
      // dela entrou no encadeamento) - não dá para trocar a foto depois.
      if (m.foto_sha256 !== foto.sha256) return erro(400, "Foto não corresponde à registrada na marcação.");
      try {
        await fotosPonto.salvar(caminhoFotoMarcacao(m.obra_id, m.marcado_em, m.id), foto.buffer);
      } catch {
        return erro(503, "Foto pendente: confira a conexão do OneDrive. O aparelho tentará enviar novamente.", { code: "PONTO_FOTO_INDISPONIVEL" });
      }
      return ok({ recebida: true });
    },

    async "ponto-cadastrar-biometria"({ body, headers }) {
      const { dispositivo, falha } = await doAparelho(headers, body);
      if (falha) return falha;
      const dados = await lerDados();
      // Qualquer funcionário ATIVO da empresa pode ter o rosto cadastrado em
      // qualquer aparelho (a lotação dele não importa). O RESPONSÁVEL é que
      // precisa estar autorizado na obra deste aparelho (conferido abaixo).
      const funcionario = funcionariosAtivos(dados?.employees, dataLocal(agora())).find(f => f.id === texto(body.employeeId));
      if (!funcionario) return erro(400, "Funcionário não está ativo no cadastro do ARCD.");
      const vetor = Array.isArray(body.vetor) ? body.vetor.map(Number) : [];
      if (vetor.length < 64 || vetor.length > 1024 || vetor.some(v => !Number.isFinite(v))) return erro(400, "Vetor facial inválido.");
      const consentimento = body.consentimento || {};
      if (!texto(consentimento.termoVersao) || !texto(consentimento.aceitoEm)) return erro(400, "Sem o consentimento do funcionário a biometria não pode ser cadastrada (LGPD).");
      const responsavelId = texto(body.responsavelId);
      const { data: resp, error: errResp } = await db.from("ponto_responsaveis").select("user_id,obras,ativo,pin_hash,pin_salt,pin_iteracoes").eq("company_id", company).eq("user_id", responsavelId).maybeSingle();
      if (errResp) throw errResp;
      if (!resp?.ativo || ((resp.obras || []).length && !(resp.obras || []).map(String).includes(String(dispositivo.obra_id)))) return erro(403, "Responsável sem permissão nesta obra.");
      // O PIN do responsável autoriza o cadastro também aqui, não só no aparelho:
      // com o token do aparelho em mãos ninguém troca o rosto de outra pessoa sem
      // ele. PIN enviado é sempre conferido; ausente só passa enquanto houver
      // aparelho antigo em campo (exigirPinNoCadastro desligado).
      const pin = texto(body.pinResponsavel).replace(/\D/g, "");
      if (pin || exigirPinNoCadastro) {
        const sujeito = `ponto-pin-cadastro|${dispositivo.id}|${responsavelId}`;
        const limite = await limitarTentativas(sujeito, "status");
        if (limite?.blocked) return erro(429, "Muitas tentativas de PIN. Aguarde e tente de novo.", { retry: limite.retry });
        const esperado = Buffer.from(String(resp.pin_hash || ""), "hex");
        const obtido = pin.length >= 4 && resp.pin_salt ? Buffer.from(hashPin(pin, resp.pin_salt, Number(resp.pin_iteracoes) || PIN_ITERACOES), "hex") : Buffer.alloc(0);
        if (!esperado.length || obtido.length !== esperado.length || !crypto.timingSafeEqual(obtido, esperado)) {
          await limitarTentativas(sujeito, "failure");
          return erro(403, "PIN do responsável incorreto. O cadastro não foi salvo.", { code: "PONTO_PIN_INCORRETO" });
        }
        await limitarTentativas(sujeito, "success");
      }
      const id = crypto.randomUUID();
      const fotos = [];
      for (const [i, bruto] of (Array.isArray(body.fotos) ? body.fotos.slice(0, 5) : []).entries()) {
        const foto = decodificarFoto(bruto);
        if (!foto || foto.invalida) return erro(400, foto?.invalida || "Foto do cadastro ausente.");
        const caminho = `biometria/${funcionario.id}/${id}-${i + 1}.jpg`;
        try {
          const referencia = await fotosPonto.salvar(caminho, foto.buffer);
          fotos.push({ ...referencia, sha256: foto.sha256 });
        } catch {
          return erro(503, "Cadastro não concluído: confira a conexão do OneDrive e tente novamente.", { code: "PONTO_FOTO_INDISPONIVEL" });
        }
      }
      const { error } = await db.from("ponto_biometrias").insert({
        company_id: company, id, employee_id: funcionario.id, modelo: texto(body.modelo) || "desconhecido", vetor,
        qualidade: Number.isFinite(Number(body.qualidade)) ? Number(body.qualidade) : null, fotos,
        consentimento: { termoVersao: texto(consentimento.termoVersao), aceitoEm: texto(consentimento.aceitoEm), textoSha256: texto(consentimento.textoSha256) },
        cadastrado_por: responsavelId, dispositivo_id: dispositivo.id,
      });
      if (error) throw error;
      return ok({ biometriaId: id, employeeId: funcionario.id });
    },
  };

  // cron: true quando a chamada veio da rotina agendada autenticada (api/data.js).
  return async function tratar({ action, body = {}, headers = {}, cron = false }) {
    const acao = acoes[action];
    if (!acao) return erro(400, "Ação do ponto eletrônico desconhecida.");
    return acao({ body, headers, cron });
  };
}

export const ehAcaoPonto = action => typeof action === "string" && action.startsWith("ponto-");
// Reexportado para o app e os testes compartilharem o mesmo cálculo.
export { calcularHashMarcacao };
