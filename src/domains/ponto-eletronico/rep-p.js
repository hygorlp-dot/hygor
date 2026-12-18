// Identificação formal do programa REP-P. Puro.
//
// Registro no INPI: certificado de registro de programa de computador,
// processo BR512026010318-5, expedido em 17/11/2026 para a versão congelada
// 2026.11.06-a7ab5156. O registro identifica o programa e sua autoria; não
// atesta conformidade com a Portaria 671/2021.
// Enquanto houver pendência, nenhuma tela pode dizer "REP-P conforme".
export const REP_P = Object.freeze({
  nomeOficial: "MARCELL Ponto",       // título do certificado do INPI
  nomeProvisorio: "MARCELL Ponto de Obra",
  versao: "0.2.0-tecnica",            // versão técnica (não é versão registrada)
  desenvolvedor: "MARCELL ENGENHARIA LTDA", // titular do registro
  inpiRegistrationNumber: "BR512026010318-5",
  versaoRegistradaInpi: "2026.11.06-a7ab5156", // material congelado que o INPI certificou
});

export function situacaoRepP(config = REP_P) {
  const pendencias = [];
  if (!config.nomeOficial) pendencias.push("nome oficial do programa não definido");
  if (!config.desenvolvedor) pendencias.push("desenvolvedor não informado");
  if (!config.inpiRegistrationNumber) pendencias.push("registro no INPI pendente (após congelar a versão final)");
  // O certificado vale para o material congelado. O código em uso recebeu
  // alterações depois dele; só o responsável jurídico decide se a versão final
  // exige novo registro.
  else pendencias.push(`o código em uso difere da versão registrada no INPI (${config.versaoRegistradaInpi || "não identificada"}); confirmar se a versão final exige novo registro`);
  // Geradores locais não comprovam configuração, assinatura ou operação em
  // produção; preencher um identificador não certifica o sistema.
  pendencias.push("AFD, AEJ, assinatura ICP-Brasil, atestado técnico e acesso do trabalhador dependem de configuração e validação formal");
  const rotulo = config.inpiRegistrationNumber
    ? `Programa registrado no INPI (${config.inpiRegistrationNumber}) - conformidade REP-P não declarada`
    : "Em desenvolvimento - não é REP-P registrado";
  return { conforme: false, pendencias, rotulo };
}
