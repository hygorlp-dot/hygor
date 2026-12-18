#!/usr/bin/env node
// Congela material técnico; não envia pedido, não paga GRU e não registra o software.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { congelarFontesInpi, selecionarFontesInpi, verificarMaterialInpi } from "./lib/material-inpi.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = name => { const i = args.indexOf("--" + name); if (i < 0 || !args[i + 1] || args[i + 1].startsWith("--")) throw Error("ARGUMENTO_OBRIGATORIO"); return args[i + 1]; };
async function main() {
  const nome = arg("nome"), versao = arg("versao"), dir = path.resolve(arg("saida"));
  const git = (...commands) => execFileSync("git", commands, { cwd: root, encoding: "utf8", windowsHide: true, maxBuffer: 10_000_000 });
  const files = selecionarFontesInpi(git("ls-files", "--cached", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean));
  const { material, arquivos, hashMaterialTecnico } = await congelarFontesInpi(root, files);
  const manifesto = { formato: 2, nome, versao, commitBase: git("rev-parse", "HEAD").trim(),
    incluiAlteracoesLocais: !!git("status", "--porcelain", "--untracked-files=all").trim(),
    algoritmo: "SHA-512", hashMaterialTecnico,
    escopo: "Fontes web/backend, migrações SQL, fontes Android, configurações de ambiente/plugins, app.json/eas.json/config dos módulos Expo, scripts, testes, manifests/locks npm e requirements do assinador deste checkout. Inclui módulos do ERP; a seleção definitiva do programa deve ser conferida pelo titular. Não seleciona dependências instaladas, modelos biométricos, assets, APK, formatos de credenciais ou documentos privados. Revisar segredos eventualmente embutidos nas fontes antes de compartilhar. Não é o ZIP definitivo nem o certificado INPI.",
    arquivos, registroEfetuado: false,
    orientacao: "Conferir autoria, titularidade, dependências e escopo antes do e-Software. Conservar os bytes exatos e guardar o SHA-512 separadamente. A verificação de integridade não comprova autoria, conformidade REP-P ou assinatura digital." };
  verificarMaterialInpi(material, manifesto, hashMaterialTecnico);
  await mkdir(dir);
  await writeFile(path.join(dir, "material-tecnico.bin"), material, { flag: "wx", mode: 0o600 });
  await writeFile(path.join(dir, "manifesto-inpi.json"), JSON.stringify(manifesto, null, 2), { flag: "wx", mode: 0o600 });
  await writeFile(path.join(dir, "material-tecnico.sha512"), hashMaterialTecnico + "  material-tecnico.bin\n", { flag: "wx", mode: 0o600 });
  process.stdout.write("Material local preparado: " + files.length + " fontes. Nenhum registro solicitado ao INPI.\n");
}
main().catch(() => { process.stderr.write("Preparação bloqueada; revise os argumentos e use uma pasta nova.\n"); process.exitCode = 1; });
