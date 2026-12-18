// Aparelho desativado (revogado) com batidas ainda não enviadas. Puro.
//
// O MARCELL não aceita mais nada deste aparelho, e parear de novo cria outro
// aparelho: o banco antigo é arquivado e nada o envia depois. A tela precisa
// dizer isso (antes dizia só "nenhuma batida foi apagada") e o arquivamento
// precisa ficar registrado, para o suporte saber que há batidas a recuperar.
const batidas = n => (n === 1 ? "1 batida" : `${n} batidas`);

export function telaAparelhoDesativado(pendentes = 0) {
  const n = Number(pendentes) || 0;
  if (n <= 0) return {
    texto: "Este aparelho foi desativado no MARCELL. Todas as batidas dele já foram enviadas. Para voltar a usar, gere um código novo no MARCELL.",
    confirmacao: null,
  };
  return {
    texto: `Este aparelho foi desativado no MARCELL e ainda guarda ${batidas(n)} que não ${n === 1 ? "foi enviada" : "foram enviadas"}. O MARCELL não aceita mais envios deste aparelho. Avise o RH antes de continuar: ${n === 1 ? "ela precisa" : "elas precisam"} ser ${n === 1 ? "recuperada" : "recuperadas"} pelo suporte.`,
    confirmacao: {
      titulo: `Arquivar ${batidas(n)} sem envio?`,
      mensagem: `Ao parear de novo, ${n === 1 ? "essa batida fica arquivada" : "essas batidas ficam arquivadas"} neste aparelho e não ${n === 1 ? "é enviada" : "são enviadas"} sozinha${n === 1 ? "" : "s"}. Nada é apagado, mas só o suporte consegue recuperar. Continue apenas depois de avisar o RH.`,
      confirmar: "Parear e arquivar",
    },
  };
}

// Lista (no banco novo) do que ficou arquivado sem envio em pareamentos
// anteriores. anteriores = lista já registrada no banco que está sendo arquivado.
export function registroDeArquivamento(anteriores, { pendentes = 0, fotos = 0, dispositivoId = "", em }) {
  const lista = Array.isArray(anteriores) ? anteriores.filter(x => x && Number.isFinite(Number(x.pendentes))) : [];
  if (!(Number(pendentes) > 0) && !(Number(fotos) > 0)) return lista;
  return [...lista, { pendentes: Number(pendentes) || 0, fotos: Number(fotos) || 0, dispositivoId: String(dispositivoId || ""), em: String(em || "") }].slice(-20);
}

export const totalArquivadoSemEnvio = lista => (Array.isArray(lista) ? lista : []).reduce((s, x) => s + (Number(x?.pendentes) || 0), 0);
