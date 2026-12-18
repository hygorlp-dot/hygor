// Configuração dinâmica: separação dos ambientes e identificação do build.
// SDK, módulos e permissões continuam em app.json.
const { execSync } = require("node:child_process");
const { resolverServidor, SUFIXO_PACOTE_HOMOLOGACAO } = require("./config/ambiente");

function commitCurto() {
  const daEas = process.env.EAS_BUILD_GIT_COMMIT_HASH;
  if (daEas) return daEas.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"], cwd: __dirname }).toString().trim();
  } catch {
    return "";
  }
}

// Metadados do build (sem segredo): perfil e ID vêm das variáveis públicas
// da EAS (EAS_BUILD_PROFILE, EAS_BUILD_ID); a data é a da geração da
// configuração. Local: perfil "local". Homologação usa versionCode explícito.
module.exports = ({ config }) => {
  const { ambiente, apiUrl } = resolverServidor({ ambiente: process.env.PONTO_AMBIENTE, urlEnv: process.env.PONTO_API_URL, urlPadrao: config.extra?.apiUrl });
  const varianteHomologacao = String(process.env.PONTO_HOMOLOGACAO_VARIANT || "").trim().toLowerCase();
  const variantePilotoProducao = String(process.env.PONTO_PRODUCAO_PILOTO_VARIANT || "").trim().toLowerCase();
  const validarVariante=(nome,valor)=>{
    if(valor&&!/^[a-z][a-z0-9]{0,15}$/.test(valor))throw new Error(`${nome} inválida: use 1 a 16 caracteres minúsculos, começando por letra.`);
  };
  // Empresa do ERP (separação ARCD/MRC): vai em toda requisição do aparelho.
  const empresa = String(process.env.PONTO_EMPRESA || "").trim().toLowerCase();
  if (empresa && !["arcd", "mrc"].includes(empresa)) throw new Error("PONTO_EMPRESA inválida: use arcd ou mrc.");
  if (variantePilotoProducao === "mrc" && empresa !== "mrc") throw new Error("O piloto da MRC exige PONTO_EMPRESA=mrc: sem ela o aparelho falaria com a ARCD.");
  validarVariante("PONTO_HOMOLOGACAO_VARIANT",varianteHomologacao);
  validarVariante("PONTO_PRODUCAO_PILOTO_VARIANT",variantePilotoProducao);
  if(varianteHomologacao&&variantePilotoProducao)throw new Error("Escolha homologação OU piloto de produção; não use as duas variantes no mesmo build.");
  if(variantePilotoProducao&&ambiente!=="producao")throw new Error("PONTO_PRODUCAO_PILOTO_VARIANT só pode ser usado com PONTO_AMBIENTE=producao.");
  const versionCode = Number(process.env.PONTO_VERSION_CODE || 5);
  if (ambiente === "homologacao" && (!Number.isSafeInteger(versionCode) || versionCode < 5)) throw new Error("PONTO_VERSION_CODE precisa ser inteiro, a partir de 5, para homologação.");
  if (variantePilotoProducao && (!Number.isSafeInteger(versionCode) || versionCode < 17)) throw new Error("PONTO_VERSION_CODE precisa ser inteiro, a partir de 17, para piloto de produção.");
  const pilotoProducao=ambiente==="producao"&&!!variantePilotoProducao;
  const usbLocal=!!process.env.PONTO_USB_CA_FILE;
  if(usbLocal&&(ambiente!=="homologacao"||!varianteHomologacao||new URL(apiUrl).hostname!=="homologacao.127.0.0.1.nip.io"))throw new Error("CA USB exige homologação separada e host local fixo.");
  return {
    ...config,
    ...(ambiente === "homologacao" ? {
      name: varianteHomologacao==="repp20"?"MARCELL Ponto · Testes USB":`${config.name} (HOMOLOGAÇÃO${varianteHomologacao ? ` ${varianteHomologacao.toUpperCase()}` : ""})`,
      version: varianteHomologacao==="repp20"?"1.1.5":"1.1.1",
      android: { ...config.android, package: `${config.android.package}${SUFIXO_PACOTE_HOMOLOGACAO}${varianteHomologacao ? `.${varianteHomologacao}` : ""}`, versionCode },
      plugins: [...(config.plugins || []), "./plugins/with-homolog-signing",...(usbLocal?["./plugins/with-usb-local-ca"]:[])],
    } : pilotoProducao ? {
      name: variantePilotoProducao === "mrc" ? "MARCELL Ponto · MRC" : variantePilotoProducao === "repp19" ? "MARCELL Ponto · Candidato 19" : variantePilotoProducao === "h204fix" ? "MARCELL Ponto · Câmera corrigida" : `${config.name} (PILOTO PRODUÇÃO ${variantePilotoProducao.toUpperCase()})`,
      version: variantePilotoProducao === "mrc" ? "1.2.0" : variantePilotoProducao === "repp19" ? "1.1.4" : variantePilotoProducao === "h204fix" ? "1.1.3" : "1.1.2",
      android: { ...config.android, package: `${config.android.package}.piloto.${variantePilotoProducao}`, versionCode },
      // Chave própria e pacote separado: fala com produção, mas nunca substitui
      // o app oficial nem é elegível a publicação na loja.
      plugins: [...(config.plugins || []), "./plugins/with-homolog-signing"],
    } : {}),
    extra: {
      ...config.extra, ambiente, apiUrl, empresa,
      commit: commitCurto(),
      buildPerfil: process.env.PONTO_BUILD_PROFILE || process.env.EAS_BUILD_PROFILE || "local",
      buildId: process.env.PONTO_BUILD_ID || process.env.EAS_BUILD_ID || "",
      homologacaoVariante: varianteHomologacao || "",
      producaoPilotoVariante: variantePilotoProducao || "",
      buildEm: process.env.PONTO_BUILD_TIMESTAMP || new Date().toISOString(),
      sourceFingerprint: process.env.PONTO_SOURCE_FINGERPRINT || "",
      sourceDirty: process.env.PONTO_SOURCE_DIRTY === "1",
    },
  };
};
