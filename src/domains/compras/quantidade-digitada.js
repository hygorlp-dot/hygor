// Número digitado em pt-BR nos formulários de compra. "1.000" é mil, não um:
// ponto seguido de grupos de 3 dígitos é milhar; nos demais casos, ponto ou
// vírgula marcam a casa decimal ("1,5" e "1.5" são um e meio). Texto que não é
// número devolve 0, e o formulário recusa o envio.
export function quantidadeDigitada(valor) {
  const texto = String(valor ?? '').trim();
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(texto)) return Number(texto.replace(/\./g, '').replace(',', '.'));
  if (/^\d+(?:[,.]\d+)?$/.test(texto)) return Number(texto.replace(',', '.'));
  return 0;
}
