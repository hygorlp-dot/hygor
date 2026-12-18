// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { congelarFontesInpi, selecionarFontesInpi, verificarMaterialInpi } from "./material-inpi.mjs";

const dirs = [];
const temporary = async () => { const dir = await mkdtemp(path.join(tmpdir(), "material-inpi-")); dirs.push(dir); return dir; };
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }); });
async function fixture() {
  const root = await temporary();
  await mkdir(path.join(root, "src")); await mkdir(path.join(root, "migrations"));
  await writeFile(path.join(root, "src", "á.js"), "// ação\r\nexport const teste = '✓';\n");
  await writeFile(path.join(root, "migrations", "017.sql"), "-- estrutura, sem dados reais\n");
  const files = ["src/á.js", "migrations/017.sql"];
  const frozen = await congelarFontesInpi(root, files);
  return { root, files, ...frozen, manifesto: { formato: 2, algoritmo: "SHA-512", ...frozen, material: undefined } };
}

describe("congelamento preparatório e guarda do material INPI", () => {
  it("inclui configuração de ambiente e plugins necessários ao candidato Android", () => {
    const files = ["apps/ponto-obra/config/ambiente.js", "apps/ponto-obra/plugins/with-homolog-signing.js",
      "apps/ponto-obra/app.json", "apps/ponto-obra/eas.json", "apps/ponto-obra/modules/relogio-confiavel/expo-module.config.json"];
    expect(selecionarFontesInpi([...files, "apps/ponto-obra/config/credencial.json", "apps/ponto-obra/.env.local"])).toEqual(files.sort());
  });
  it("inclui migrações e Kotlin; exclui chaves, ambientes e dependências", () => {
    expect(selecionarFontesInpi(["migrations/017.sql", "src/a.js", "src/a.js", "apps/ponto-obra/modules/relogio/A.kt",
      "apps/ponto-obra/App.js", "package-lock.json", "scripts/ponto-assinatura/requirements.txt",
      ".env", "scripts/chave.pfx", "scripts/__pycache__/a.py", "node_modules/a.js", "output/a.js"]))
      .toEqual(["apps/ponto-obra/App.js", "apps/ponto-obra/modules/relogio/A.kt", "migrations/017.sql", "package-lock.json", "scripts/ponto-assinatura/requirements.txt", "src/a.js"]);
  });
  it("é reproduzível, preserva UTF-8/CRLF e verifica sem consultar o checkout", async () => {
    const f = await fixture();
    expect((await congelarFontesInpi(f.root, [...f.files].reverse())).material.equals(f.material)).toBe(true);
    await writeFile(path.join(f.root, "src", "á.js"), "outra versão");
    expect(verificarMaterialInpi(f.material, f.manifesto, f.hashMaterialTecnico)).toMatchObject({ valido: true, quantidadeFontes: 2 });
    expect((await congelarFontesInpi(f.root, f.files)).hashMaterialTecnico).not.toBe(f.hashMaterialTecnico);
  });
  it("recusa adulteração, truncamento e material excedente", async () => {
    const f = await fixture(), changed = Buffer.from(f.material); changed[changed.length - 3] ^= 1;
    for (const material of [changed, f.material.subarray(0, -1), Buffer.concat([f.material, Buffer.from("extra")])]) {
      expect(() => verificarMaterialInpi(material, f.manifesto, f.hashMaterialTecnico)).toThrow("HASH_MATERIAL_DIVERGENTE");
    }
  });
  it("não aceita substituir material e manifesto juntos sem o hash guardado separadamente", async () => {
    const f = await fixture(); await writeFile(path.join(f.root, "src", "á.js"), "adulterado");
    const other = await congelarFontesInpi(f.root, f.files);
    expect(() => verificarMaterialInpi(other.material, { ...f.manifesto, ...other }, f.hashMaterialTecnico)).toThrow("HASH_MATERIAL_DIVERGENTE");
    expect(() => verificarMaterialInpi(f.material, f.manifesto)).toThrow("HASH_ESPERADO_OBRIGATORIO");
    expect(() => verificarMaterialInpi(f.material, { ...f.manifesto, formato: 1 }, f.hashMaterialTecnico)).toThrow("FORMATO_NAO_SUPORTADO");
  });
  it("confere inventário, ordem, tamanho e hash de cada fonte", async () => {
    const f = await fixture();
    for (const arquivos of [[], f.arquivos.slice(1), [...f.arquivos].reverse(),
      f.arquivos.map(a => ({ ...a, tamanhoBytes: a.tamanhoBytes + 1 })),
      f.arquivos.map(a => ({ ...a, sha256: "0".repeat(64) }))]) {
      expect(() => verificarMaterialInpi(f.material, { ...f.manifesto, arquivos }, f.hashMaterialTecnico)).toThrow();
    }
  });
  it("recusa sufixo excedente mesmo quando o hash externo coincide", async () => {
    const f = await fixture(), material = Buffer.concat([f.material, Buffer.from("extra")]);
    const hash = createHash("sha512").update(material).digest("hex");
    expect(() => verificarMaterialInpi(material, { ...f.manifesto, hashMaterialTecnico: hash }, hash)).toThrow("MATERIAL_EXCEDENTE");
  });
  it("recusa caminho externo, separadores ambíguos, fontes ausentes e seleção vazia", async () => {
    const f = await fixture();
    for (const file of ["../privado.js", "/src/a.js", "C:/privado.js", "src\\a.js", "src/a\nb.js", "src/ausente.js"])
      await expect(congelarFontesInpi(f.root, [file])).rejects.toThrow();
    await expect(congelarFontesInpi(f.root, [])).rejects.toThrow("SEM_FONTES");
  });
  it("não segue junction de diretório para material externo", async () => {
    const f = await fixture(), external = await temporary();
    await writeFile(path.join(external, "segredo.js"), "privado");
    await symlink(external, path.join(f.root, "link"), process.platform === "win32" ? "junction" : "dir");
    await expect(congelarFontesInpi(f.root, ["link/segredo.js"])).rejects.toThrow("LINK_NAO_PERMITIDO");
  });
});
