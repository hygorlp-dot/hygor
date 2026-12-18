// Verificação periódica em repouso: segunda a sexta, das 7h às 18h, no horário
// do aparelho (decisão do responsável em 16/12/2026). Fora disso o terminal só
// fala com o servidor ao registrar batida, voltar a conexão ou ser aberto.
export const emHorarioComercial = (agora = new Date()) =>
  agora.getDay() >= 1 && agora.getDay() <= 5 && agora.getHours() >= 7 && agora.getHours() < 18;

// O evento de rede só solicita nova sincronização. A confirmação de captura
// online continua dependendo da resposta autenticada do próprio registrador.
export function observarReconexao({ assinar, sincronizar }) {
  let encerrado = false, conectado = null, assinatura;
  try {
    assinatura = assinar(state => {
      if (encerrado) return;
      const atual = state?.isConnected === true && state?.isInternetReachable !== false;
      const retomou = atual && conectado !== true;
      conectado = atual;
      if (retomou) Promise.resolve().then(() => { if (!encerrado) return sincronizar(); }).catch(() => {});
    });
  } catch { /* O timer e o retorno ao foreground continuam como retentativa. */ }
  return () => { encerrado = true; assinatura?.remove(); };
}
