const UNIDADES=' um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' ');
const DEZENAS='  vinte trinta quarenta cinquenta sessenta setenta oitenta noventa'.split(' ');
const CENTENAS=' cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos'.split(' ');

function grupo(n){
  if(n===100)return 'cem';
  const resto=n%100;
  return [CENTENAS[Math.floor(n/100)],...(resto<20?[UNIDADES[resto]]:[DEZENAS[Math.floor(resto/10)],UNIDADES[resto%10]])].filter(Boolean).join(' e ');
}

// Até R$ 999.999,99. Vai para o recibo assinado: conferido em valor-por-extenso.test.js.
export function valorPorExtenso(valor){
  const total=Math.round((Number(valor)||0)*100);
  if(!total)return 'zero reais';
  const inteiro=Math.floor(Math.abs(total)/100),centavos=Math.abs(total)%100;
  const mil=Math.floor(inteiro/1000),resto=inteiro%1000;
  const milhares=mil?(mil===1?'mil':`${grupo(mil)} mil`):'';
  // "mil e cem", "mil e cinquenta", mas "mil cento e cinquenta".
  const ligacao=milhares&&resto?(resto<=100||resto%100===0?' e ':' '):'';
  const reais=inteiro?`${milhares}${ligacao}${grupo(resto)} ${inteiro===1?'real':'reais'}`:'';
  return (total<0?'menos ':'')+[reais,centavos&&`${grupo(centavos)} ${centavos===1?'centavo':'centavos'}`].filter(Boolean).join(' e ');
}
