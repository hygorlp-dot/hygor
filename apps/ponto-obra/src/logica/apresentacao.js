import { FUSO_PADRAO, fusoValido } from "../../../../src/domains/ponto-eletronico/estabelecimento.js";

// O que cada tela MOSTRA, decidido fora do React (puro, testado no Node).
// Nada aqui decide regra de batida: só traduz estado já existente em texto,
// tom e ícone. Regra de ouro do design: estado = ícone + texto + cor.

// ---------- Status do aparelho (canto da tela de ponto) ----------
// Conciso: o detalhe (mensagem do servidor, estabelecimento etc.) fica em
// Encarregado → Sincronização / Diagnóstico.
// situacao = { online, pendentes, aviso }; horaConfiavel = relogio.agora().
export function statusDoAparelho({ online = false, pendentes = 0, aviso = "" } = {}, { horaConfiavel = true } = {}) {
  const fila = pendentes > 0 ? `${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}` : "";
  let s;
  // Hora é o aviso mais longo: sem a fila junto, cabe ao lado da obra em 360 px.
  // Com batida parada no aparelho a fila tem prioridade: é ela que pede ação
  // de alguém, e ficava escondida atrás do aviso de hora (visto em campo).
  if (!horaConfiavel && pendentes === 0) s = { tom: "atencao", icone: "alerta", texto: "Hora não verificada", detalhe: "" };
  else if (!online) s = { tom: "neutro", icone: "offline", texto: "Offline", detalhe: fila };
  else if (aviso) s = { tom: "atencao", icone: "alerta", texto: "Envio pendente", detalhe: fila };
  else if (pendentes > 0) s = { tom: "neutro", icone: "sincronizando", texto: "Enviando", detalhe: fila };
  else s = { tom: "sucesso", icone: "ok", texto: "Sincronizado", detalhe: "" };
  return { ...s, rotuloAcessivel: `Situação: ${s.texto}${s.detalhe ? `, ${s.detalhe}` : ""}` };
}

// ---------- Fases do reconhecimento ----------
// A tela avança por fases nomeadas; texto e guia facial vêm daqui.
export const FASE = Object.freeze({
  PRONTO: "pronto",
  OLHAR: "olhar",            // tirando a foto de frente
  ANALISAR: "analisar",      // procurando quem é
  VIRAR: "virar",            // prova de vida: virar o rosto
  CONFIRMADO: "confirmado",  // identidade + prova de vida ok
  REGISTRANDO: "registrando",
});

export function instrucaoDaFase(fase, nome = "") {
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "";
  switch (fase) {
    case FASE.OLHAR: return "Olhe para a câmera";
    case FASE.ANALISAR: return "Continue olhando";
    case FASE.VIRAR: return primeiro ? `${primeiro}, vire um pouco o rosto` : "Vire um pouco o rosto";
    case FASE.CONFIRMADO: return "Identidade confirmada";
    case FASE.REGISTRANDO: return "Registrando ponto";
    default: return "Olhe para a câmera";
  }
}

// Guia facial: neutra → ouro (rosto encontrado) → verde (confirmado).
export function guiaDaFase(fase) {
  if (fase === FASE.VIRAR) return "detectado";
  if (fase === FASE.CONFIRMADO || fase === FASE.REGISTRANDO) return "confirmado";
  return "neutro";
}

export const emAndamento = fase => fase !== FASE.PRONTO;

// ---------- Falhas na tela de ponto ----------
// "reconhecimento": incerteza normal (rosto não confirmado, ângulo, distância)
// - tom neutro, nunca vermelho. "atencao": algo a resolver que não é defeito
// (cadastro desatualizado). "erro": falha real (câmera, modelos, batida
// não gravada) - tom de erro. A mensagem já vem operacional (falhas.js).
const TITULO_ERRO = {
  camera: "A câmera não respondeu",
  modelos: "Reconhecimento indisponível",
  batida: "O ponto não foi registrado",
  cadastro: "Cadastro desatualizado",
};
export function falhaNaTela({ tipo = "reconhecimento", contexto = "", mensagem = "", podeEncarregado = false } = {}) {
  if (tipo === "atencao") return { tom: "atencao", icone: "alerta", titulo: TITULO_ERRO[contexto] || "Chame o encarregado", mensagem, podeEncarregado };
  if (tipo === "erro") return { tom: "erro", icone: "erro", titulo: TITULO_ERRO[contexto] || "Algo deu errado", mensagem, podeEncarregado };
  return { tom: "neutro", icone: "alerta", titulo: "Não consegui confirmar seu rosto", mensagem: mensagem || "Olhe de frente e tente novamente.", podeEncarregado };
}

// ---------- Sem câmera ----------
// estado = estadoPermissaoCamera() (falhas.js). O ponto nunca fica impedido:
// sempre há o caminho do encarregado (registro sem foto).
export function telaSemCamera(estado) {
  const configuracoes = estado === "configuracoes";
  return {
    titulo: "Câmera necessária",
    texto: configuracoes
      ? "A permissão da câmera foi negada. Abra as configurações do app, toque em \"Permissões\" e libere a \"Câmera\"."
      : "O ponto é registrado pelo reconhecimento do rosto. Permita o uso da câmera.",
    acao: configuracoes ? "abrir_configuracoes" : "pedir_permissao",
    rotuloAcao: configuracoes ? "Abrir configurações" : "Permitir câmera",
    alternativa: "Registrar com encarregado",
  };
}

// ---------- Comprovante (estado de sucesso) ----------
// A Portaria exige acesso do trabalhador ao registro: tudo o que o
// comprovante antigo mostrava continua aqui, em hierarquia. NSR: o app
// nunca mostra um número - só diz que o MARCELL atribui depois do envio.
// c = retorno de registrar() (App.js); hora já formatada pela tela.
export function linhasDoComprovante(c, { obra = null, online = false, fuso = FUSO_PADRAO, estabelecimento = null } = {}) {
  const detalhes = [
    { rotulo: "CPF", valor: c.cpfMascarado || "não informado", mono: true },
    { rotulo: "Código do registro", valor: String(c.hash || "").slice(0, 16), mono: true },
    { rotulo: "NSR", valor: "número oficial, sai depois do envio ao MARCELL" },
  ];
  const avisos = [];
  if (!c.horaConfiavel) avisos.push("Seu ponto está guardado. A hora ainda será conferida pelo MARCELL.");
  if (c.avisoFoto) avisos.push(c.avisoFoto);
  const ms = Date.parse(c.marcadoEm);
  return {
    titulo: "Ponto registrado",
    nome: c.nome,
    saudacao: Number.isFinite(ms) ? `${saudacao(ms, fuso)}, ${c.nome}` : c.nome,
    hora: Number.isFinite(ms) ? formatarHora(ms, fuso, { segundos: true }) : "",
    // Marcações da pessoa hoje neste aparelho (a última é esta).
    batidasHoje: Array.isArray(c.batidasHoje) && c.batidasHoje.length > 1 ? c.batidasHoje.slice(-6) : [],
    obra: obra?.nome || "",
    // Quem emprega e onde: vem do estabelecimento cadastrado no MARCELL.
    empregador: empregadorDoCadastro(estabelecimento),
    historico: Array.isArray(c.historico48h) ? c.historico48h : [],
    registro: `Registro local nº ${c.localSequence}`,
    numeroRegistro: String(c.localSequence),
    envio: online
      ? { tom: "neutro", icone: "sincronizando", texto: "Enviando ao MARCELL" }
      : { tom: "neutro", icone: "offline", texto: "Salvo no aparelho", detalhe: "Será enviado automaticamente." },
    detalhes,
    avisos,
  };
}

// ---------- Fuso horário ----------
// Hora mostrada no fuso do ESTABELECIMENTO da obra do aparelho (cadastrado no
// MARCELL, vem no cadastro sincronizado). Sem estabelecimento ou com fuso
// inválido, o padrão do domínio (o mesmo default do banco).
export function fusoDoCadastro(cadastro) {
  const fuso = String(cadastro?.estabelecimento?.timezone || "").trim();
  return fuso && fusoValido(fuso) ? fuso : FUSO_PADRAO;
}
export const formatarHora = (ms, fuso = FUSO_PADRAO, { segundos = false } = {}) =>
  new Date(ms).toLocaleTimeString("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit", ...(segundos ? { second: "2-digit" } : {}) });
// "Quinta-feira, 1 de outubro": só a primeira letra maiúscula.
export function formatarData(ms, fuso = FUSO_PADRAO) {
  const d = new Date(ms).toLocaleDateString("pt-BR", { timeZone: fuso, weekday: "long", day: "numeric", month: "long" });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
export const formatarDataHora = (ms, fuso = FUSO_PADRAO) => (Number.isFinite(ms) ? new Date(ms).toLocaleString("pt-BR", { timeZone: fuso }) : "nunca");

// ---------- Saudação e batidas do dia ----------
const horaLocal = (ms, fuso) => Number(new Date(ms).toLocaleString("en-US", { timeZone: fuso, hour: "2-digit", hour12: false })) % 24;
const diaLocal = (ms, fuso) => new Date(ms).toLocaleDateString("en-CA", { timeZone: fuso });

export function saudacao(ms, fuso = FUSO_PADRAO) {
  const h = horaLocal(ms, fuso);
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}

// Horários (HH:MM, fuso do estabelecimento) em que a pessoa marcou no dia da batida,
// em ordem. Só leitura dos eventos já gravados; não classifica entrada/saída
// (isso é do tratamento no MARCELL). eventos = armazem.eventosRecentes().
export function batidasDoDia(eventos, { tipo = "funcionario", id, marcadoEm, fuso = FUSO_PADRAO }) {
  const ref = Date.parse(marcadoEm);
  if (!id || !Number.isFinite(ref)) return [];
  const campo = tipo === "terceiro" ? "terceiroId" : "employeeId";
  return (eventos || [])
    .filter(e => Number(e?.formatVersion) === 2 && String(e?.[campo] || "") === String(id) && Number.isFinite(Date.parse(e?.marcadoEm)))
    .filter(e => diaLocal(Date.parse(e.marcadoEm), fuso) === diaLocal(ref, fuso))
    .map(e => Date.parse(e.marcadoEm))
    .sort((a, b) => a - b)
    .map(ms => formatarHora(ms, fuso));
}

// ---------- Empregador e consulta de 48 horas ----------
// Identificação do empregador como veio do cadastro sincronizado (estabelecimento
// da obra no MARCELL). O app só formata; não inventa nem completa a inscrição.
const MASCARAS = { cnpj: [/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5"], cpf: [/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4"] };
export function empregadorDoCadastro(estabelecimento) {
  const nome = String(estabelecimento?.nome || "").trim();
  const tipo = String(estabelecimento?.tipoInscricao || "").toLowerCase();
  const numero = String(estabelecimento?.numeroInscricao || "").replace(/\D/g, "");
  if (!nome && !numero) return null;
  const mascara = MASCARAS[tipo];
  const formatado = mascara && mascara[0].test(numero) ? numero.replace(mascara[0], mascara[1]) : numero;
  return { nome: nome || "não informado", inscricao: numero ? `${tipo ? tipo.toUpperCase() : "Inscrição"} ${formatado}` : "" };
}

// Marcações da pessoa NESTE aparelho nas últimas 48 horas, da mais recente para
// a mais antiga, agrupadas por dia local. Só leitura dos eventos gravados.
// pendentes = ids (eventId) ainda não confirmados pelo MARCELL. Sem NSR: o app
// nunca mostra número fiscal.
export const JANELA_CONSULTA_MS = 48 * 60 * 60 * 1000;
export function batidasDe48Horas(eventos, { tipo = "funcionario", id, agoraMs, fuso = FUSO_PADRAO, pendentes = [] } = {}) {
  if (!id || !Number.isFinite(agoraMs)) return [];
  const campo = tipo === "terceiro" ? "terceiroId" : "employeeId";
  const aEnviar = new Set(pendentes);
  const dias = new Map();
  (eventos || [])
    .filter(e => Number(e?.formatVersion) === 2 && String(e?.[campo] || "") === String(id))
    .map(e => ({ e, ms: Date.parse(e?.marcadoEm) }))
    // Sem corte para o futuro: batida gravada com o relógio adiantado continua visível.
    .filter(({ ms }) => Number.isFinite(ms) && agoraMs - ms <= JANELA_CONSULTA_MS)
    .sort((a, b) => b.ms - a.ms)
    .forEach(({ e, ms }) => {
      const dia = diaLocal(ms, fuso);
      if (!dias.has(dia)) dias.set(dia, { dia, titulo: dia === diaLocal(agoraMs, fuso) ? "Hoje" : formatarData(ms, fuso), itens: [] });
      dias.get(dia).itens.push({
        id: String(e.eventId || e.localSequence),
        hora: formatarHora(ms, fuso, { segundos: true }),
        situacao: `Registro local nº ${e.localSequence} · ${aEnviar.has(e.eventId) ? "salvo no aparelho" : "enviado ao MARCELL"}`,
      });
    });
  return [...dias.values()];
}

// Frase falada na confirmação (só o primeiro nome).
export function falaDeConfirmacao(nome, ms, fuso = FUSO_PADRAO) {
  const primeiro = String(nome || "").trim().split(/\s+/)[0];
  return primeiro ? `${saudacao(ms, fuso)}, ${primeiro}. Ponto registrado.` : "Ponto registrado.";
}

// ---------- Modo Encarregado ----------
// Menu em seções (como Ajustes): cada linha = rótulo, valor opcional, chevron.
// resumo = resumoCadastro(cadastro); situacao = estado da tela.
export function secoesDoEncarregado({ resumo = {}, situacao = {} } = {}) {
  const pendentes = situacao.pendentes || 0;
  return [
    { titulo: "Cadastros", linhas: [
      { id: "cadastro", rotulo: "Cadastrar rosto", valor: resumo.totalFuncionarios ? `${resumo.comRosto} de ${resumo.totalFuncionarios}` : "" },
      { id: "funcionarios", rotulo: "Funcionários", valor: resumo.totalFuncionarios ? String(resumo.totalFuncionarios) : "" },
    ] },
    { titulo: "Registros", linhas: [
      { id: "manual", rotulo: "Registrar funcionário" },
      { id: "terceiro", rotulo: "Acesso de terceirizado" },
    ] },
    { titulo: "Sistema", linhas: [
      { id: "sincronizacao", rotulo: "Sincronização", valor: pendentes ? `${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}` : situacao.online ? "Em dia" : "Offline",
        tom: situacao.aviso || situacao.fotosComProblema ? "atencao" : null },
      { id: "diagnostico", rotulo: "Diagnóstico" },
      { id: "voz", rotulo: "Confirmação por voz", valor: situacao.voz === false ? "Desligada" : "Ligada", acao: true },
      { id: "fixar", rotulo: "Fixar aplicativo na tela", acao: true },
    ] },
  ];
}

// ---------- Funcionários ----------
// Lista de consulta (funcionário é global da empresa): quem tem rosto e quem
// não tem, por escrito e com ícone. Ordem: sem rosto primeiro (é o que o
// encarregado precisa resolver), depois por nome.
export function situacaoDosFuncionarios(cadastro) {
  const comRosto = new Set((cadastro?.biometrias || []).map(b => String(b.employeeId)));
  const obraDoAparelho = String(cadastro?.obra?.id || "");
  return (cadastro?.funcionarios || [])
    .map(f => {
      const temRosto = comRosto.has(String(f.id));
      const outraObra = !!f.lotacaoObraId && !!obraDoAparelho && String(f.lotacaoObraId) !== obraDoAparelho;
      return {
        id: f.id, nome: f.nome, funcao: f.funcao || "",
        rosto: temRosto ? { tom: "sucesso", icone: "ok", texto: "Rosto cadastrado" } : { tom: "neutro", icone: "offline", texto: "Sem rosto" },
        // Lotação é só informação (pode bater em qualquer obra).
        lotacao: f.lotacaoObraNome
          ? `Lotação: ${f.lotacaoObraNome}`
          : (outraObra ? "Lotado em outra obra" : ""),
      };
    })
    .sort((a, b) => Number(a.rosto.icone === "ok") - Number(b.rosto.icone === "ok") || a.nome.localeCompare(b.nome, "pt-BR"));
}

// ---------- Inatividade do modo Encarregado ----------
// O modo fecha sozinho para não ficar aberto e esquecido, mas avisa antes:
// fechar sem aviso descartava um cadastro em andamento (visto em campo).
// Devolve { fechar, restanteS }; restanteS só existe na janela de aviso.
export function avisoDeInatividade(ociosoMs, limiteMs, avisoMs = 30_000) {
  const restante = limiteMs - ociosoMs;
  if (restante <= 0) return { fechar: true, restanteS: null };
  return { fechar: false, restanteS: restante <= avisoMs ? Math.ceil(restante / 1000) : null };
}

// ---------- Cadastro facial guiado ----------
export const PASSO_CADASTRO = Object.freeze({ PESSOA: "pessoa", INTRO: "intro", TERMO: "termo", CAPTURA: "captura", CONCLUIDO: "concluido" });
export function passoDoCadastro({ pessoa = null, introVista = false, aceitoEm = null, concluido = false } = {}) {
  if (!pessoa) return PASSO_CADASTRO.PESSOA;
  if (concluido) return PASSO_CADASTRO.CONCLUIDO;
  if (!introVista) return PASSO_CADASTRO.INTRO;
  if (!aceitoEm) return PASSO_CADASTRO.TERMO;
  return PASSO_CADASTRO.CAPTURA;
}
export const rotuloDaCaptura = (feitas, total) => `${Math.min(feitas + 1, total)} de ${total}`;

// ---------- Pareamento ----------
// 8 casas, em dois grupos de 4 (mais fácil de copiar do MARCELL).
export function casasDoCodigo(codigo, total = 8) {
  const digitos = String(codigo || "").replace(/\D/g, "").slice(0, total);
  return Array.from({ length: total }, (_, i) => ({ digito: digitos[i] || "", ativa: i === Math.min(digitos.length, total - 1) && digitos.length < total }));
}
