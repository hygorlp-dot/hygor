// Material preparatório local. Não é certificado, pedido nem assinatura digital.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";

const digest = (bytes, algorithm = "sha256") => createHash(algorithm).update(bytes).digest("hex");
export function selecionarFontesInpi(files) {
  return [...new Set(files)].filter(f =>
    /^(?:apps\/ponto-obra\/)?package(?:-lock)?\.json$/.test(f)
    || f === "scripts/ponto-assinatura/requirements.txt"
    || /^apps\/ponto-obra\/(?:app|eas)\.json$/.test(f)
    || /^apps\/ponto-obra\/modules\/[^/]+\/expo-module\.config\.json$/.test(f)
    || ((/^(src|server|api|migrations|scripts|apps\/ponto-obra\/(?:src|modules|scripts|config|plugins))\//.test(f)
      || /^apps\/ponto-obra\/(?:App|index|app.config|metro.config)\.js$/.test(f))
    && /\.(?:js|jsx|ts|tsx|mjs|py|sql|kt|gradle|xml)$/.test(f)
    && !/(?:^|\/)(?:tmp|output|node_modules|__pycache__)\//.test(f))).sort();
}

function validarCaminho(file) {
  if (typeof file !== "string" || !file || /[\\\r\n\0:]/.test(file)
    || file.split("/").some(p => !p || p === "." || p === "..")) throw Error("CAMINHO_INVALIDO");
}

async function lerFonte(root, file) {
  validarCaminho(file);
  let resolved = root;
  // Recusar também junctions/symlinks nos ancestrais, não apenas no arquivo.
  for (const part of file.split("/")) {
    resolved = path.join(resolved, part);
    if ((await lstat(resolved)).isSymbolicLink()) throw Error("LINK_NAO_PERMITIDO");
  }
  if (!(await lstat(resolved)).isFile()) throw Error("FONTE_NAO_REGULAR");
  const actual = await realpath(resolved);
  const relative = path.relative(root, actual);
  if (relative.startsWith(".." + path.sep) || relative === ".." || path.isAbsolute(relative)) throw Error("CAMINHO_INVALIDO");
  return readFile(actual);
}

export async function congelarFontesInpi(rootPath, files) {
  const root = await realpath(rootPath), chunks = [], arquivos = [];
  if (!files.length) throw Error("SEM_FONTES");
  for (const file of [...new Set(files)].sort()) {
    const bytes = await lerFonte(root, file);
    chunks.push(Buffer.from(file + "\n" + bytes.length + "\n"), bytes, Buffer.from("\n"));
    arquivos.push({ arquivo: file, tamanhoBytes: bytes.length, sha256: digest(bytes) });
  }
  // Recusar alterações durante a leitura. O pacote é a evidência definitiva dos
  // bytes capturados; um checkout posterior pode legitimamente ser diferente.
  for (const source of arquivos) {
    if (digest(await lerFonte(root, source.arquivo)) !== source.sha256) throw Error("FONTE_ALTERADA_DURANTE_CONGELAMENTO");
  }
  const material = Buffer.concat(chunks);
  return { material, arquivos, hashMaterialTecnico: digest(material, "sha512") };
}

// Independente do checkout: confere os bytes preservados e a lista inteira,
// inclusive truncamento, bytes extras e adulteração dos hashes individuais.
export function verificarMaterialInpi(material, manifesto, hashEsperado) {
  if (manifesto?.formato !== 2) throw Error("FORMATO_NAO_SUPORTADO");
  if (!/^[a-f0-9]{128}$/.test(hashEsperado || "")) throw Error("HASH_ESPERADO_OBRIGATORIO");
  if (manifesto.algoritmo !== "SHA-512" || manifesto.hashMaterialTecnico !== hashEsperado
    || digest(material, "sha512") !== hashEsperado) throw Error("HASH_MATERIAL_DIVERGENTE");
  if (!Array.isArray(manifesto.arquivos) || !manifesto.arquivos.length) throw Error("MANIFESTO_INVALIDO");
  let cursor = 0, previous = "";
  const line = () => {
    const end = material.indexOf(10, cursor);
    if (end < 0) throw Error("MATERIAL_TRUNCADO");
    const value = material.subarray(cursor, end).toString("utf8");
    cursor = end + 1;
    return value;
  };
  for (const source of manifesto.arquivos) {
    validarCaminho(source.arquivo);
    if (source.arquivo <= previous || line() !== source.arquivo) throw Error("INVENTARIO_DIVERGENTE");
    previous = source.arquivo;
    const length = line(), size = Number(length);
    if (!/^(0|[1-9]\d*)$/.test(length) || !Number.isSafeInteger(size)
      || cursor + size >= material.length || source.tamanhoBytes !== size) throw Error("TAMANHO_INVALIDO");
    const bytes = material.subarray(cursor, cursor + size);
    cursor += size;
    if (material[cursor++] !== 10 || digest(bytes) !== source.sha256) throw Error("FONTE_DIVERGENTE");
  }
  if (cursor !== material.length) throw Error("MATERIAL_EXCEDENTE");
  return { valido: true, quantidadeFontes: manifesto.arquivos.length, hashMaterialTecnico: hashEsperado };
}
