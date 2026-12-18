import { gzipSync, gunzipSync } from "zlib";

const MARKER = "arcd-gzip-base64-v1";
const MIN_BYTES = 64 * 1024;

export const isEncodedAppData = value => value?.__arcdEncoding === MARKER && typeof value?.data === "string";

export const decodeAppData = value => {
  let parsed=value;
  if(typeof parsed==="string"){try{parsed=JSON.parse(parsed);}catch{return {};}}
  if(!isEncodedAppData(parsed))return parsed||{};
  try{return JSON.parse(gunzipSync(Buffer.from(parsed.data,"base64")).toString("utf8"));}
  catch(error){console.error("Falha ao descompactar dados do ArcD:",error);throw new Error("Não foi possível abrir os dados compactados da empresa.");}
};

export const encodeAppData = value => {
  if(isEncodedAppData(value))return value;
  const json=JSON.stringify(value||{});
  if(Buffer.byteLength(json,"utf8")<MIN_BYTES)return value||{};
  return {__arcdEncoding:MARKER,data:gzipSync(json,{level:6}).toString("base64")};
};

export const compactProfiles = payload => ({
  usuarios:(payload?.usuarios||[]).map(u=>({
    id:u.id,
    nome:u.nome,
    role:u.role,
    email:u.email||"",
    authUserId:u.authUserId||"",
    pin:u.pin||"",
    obraId:u.obraId||"",
    active:u.active!==false,
    ...(u.financeAccess===true?{financeAccess:true}:{}),
  })),
  // O escopo de upload do OneDrive (server/onedrive-scope.js) resolve a obra
  // a partir deste índice compacto, não do blob completo. Sem isso, toda
  // obra fica "indisponível" no upload — mesmo para usuários sem restrição.
  obras:(payload?.obras||[]).map(o=>({
    id:o.id,
    name:o.name,
    oneDriveDriveId:o.oneDriveDriveId||"",
    oneDriveFolderId:o.oneDriveFolderId||"",
    oneDriveFolders:o.oneDriveFolders&&typeof o.oneDriveFolders==="object"?o.oneDriveFolders:{},
  })),
  atualizadoEm:new Date().toISOString(),
});

// O índice de login/OneDrive (compactProfiles) guarda usuários E obras. Ele
// só era regravado quando `usuarios` mudava - obra criada ou editada ficava
// fora do índice (achado de 20/10/2026: F-05 OÁSIS HOME PARK ausente desde
// 28/09, sem escopo de upload no OneDrive). Compara o conteúdo, ignorando
// o carimbo de atualização.
const semCarimbo = indice => {
  const { atualizadoEm: _ignorado, ...resto } = indice || {};
  return JSON.stringify(resto);
};
export const profileIndexOutdated = (indice, payload) =>
  !indice || semCarimbo(indice) !== semCarimbo(compactProfiles(payload));
