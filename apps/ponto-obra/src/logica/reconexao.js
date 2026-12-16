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
