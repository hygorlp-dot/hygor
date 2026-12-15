// O que o aparelho de ponto informou sobre a própria fila na última
// sincronização (só contagens, gravadas em ponto_dispositivos.aparelho.fila).
// Puro: a tela formata datas; aqui só se decide o que dizer.
import { contar } from "../../design-system/copy.js";

const inteiro = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.trunc(Number(v)) : 0);

// null = o aparelho ainda não informa a fila (aplicativo anterior a esta função).
export function filaDoAparelho(dispositivo) {
  const f = dispositivo?.aparelho?.fila;
  if (!f || typeof f !== "object") return null;
  return { pendentes: inteiro(f.pendentes), fotos: inteiro(f.fotos), fotosComProblema: inteiro(f.fotosComProblema), arquivadas: inteiro(f.arquivadasSemEnvio), em: f.em || null };
}

// Frases para a linha do aparelho. alerta = há algo que o RH precisa resolver.
export function resumoDaFila(dispositivo) {
  const f = filaDoAparelho(dispositivo);
  if (!f) return { texto: "Fila do aparelho: não informada por esta versão do aplicativo.", alerta: false, arquivadas: "" };
  const partes = [f.pendentes && contar(f.pendentes, "batida", "batidas"), f.fotos && contar(f.fotos, "foto", "fotos")].filter(Boolean);
  return {
    texto: partes.length ? `Fila do aparelho: ${partes.join(" e ")} a enviar.` : "Fila do aparelho: vazia.",
    alerta: f.pendentes > 0 || f.arquivadas > 0,
    arquivadas: f.arquivadas ? `${contar(f.arquivadas, "batida arquivada", "batidas arquivadas")} sem envio neste aparelho, de um vínculo anterior. Chame o suporte para recuperar.` : "",
  };
}

// Texto da confirmação ao desativar. Com batidas na fila, desativar as prende no aparelho.
export function avisoAoDesativar(dispositivo) {
  const f = filaDoAparelho(dispositivo);
  const base = `Desativar "${dispositivo?.nome || "aparelho"}"? O aparelho para de registrar e precisará ser pareado de novo.`;
  if (!f) return `${base} Este aparelho não informa a fila: antes de desativar, confira nele, em Sincronização, se Batidas a enviar está em zero. O MARCELL não aceita envios de aparelho desativado.`;
  if (f.pendentes > 0) return `${base} Atenção: na última sincronização ele informou ${contar(f.pendentes, "batida ainda não enviada", "batidas ainda não enviadas")}. Se desativar agora, ${f.pendentes === 1 ? "ela fica presa" : "elas ficam presas"} no aparelho e só o suporte recupera. Sincronize o aparelho antes.`;
  return `${base} Na última sincronização a fila dele estava vazia. As marcações já recebidas continuam guardadas.`;
}
