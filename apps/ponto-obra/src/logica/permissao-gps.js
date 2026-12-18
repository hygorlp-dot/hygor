// Permissão de localização sem rajada de pedidos. Puro (as funções do
// expo-location chegam por parâmetro).
//
// O pedido abre uma tela do Android, que tira o app de "active"; ao voltar, o
// efeito que chama isto roda de novo. Pedir a cada volta virava dezenas de
// telas de permissão por segundo e o Android tirava o app da frente. Por isso:
// consulta primeiro e pede no máximo uma vez por sessão (estado.gpsPedido).
export async function garantirPermissaoGps({ consultar, pedir, estado }) {
  let { granted, canAskAgain } = await consultar();
  if (!granted && canAskAgain && !estado.gpsPedido) {
    estado.gpsPedido = true;
    ({ granted } = await pedir());
  }
  return !!granted;
}
