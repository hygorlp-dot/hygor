// Confere o projeto Android gerado pelo prebuild (CNG) - usado na CI
// (.github/workflows/quality.yml, job mobile-ponto-obra) e localmente:
//   npx expo prebuild --platform android --no-install --clean
//   node scripts/verificar-prebuild.mjs
// Falha (exit 1) se algo que o app precisa no aparelho não estiver lá.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const falhas = [];
const conferir = (ok, mensagem) => { console.log(`${ok ? "ok  " : "FALHA"} ${mensagem}`); if (!ok) falhas.push(mensagem); };
const ler = rel => (existsSync(path.join(raiz, rel)) ? readFileSync(path.join(raiz, rel), "utf8") : "");
// Argumentos fixos (nenhum vem de fora).
const autolinking = subcomando => JSON.parse(execSync(`npx expo-modules-autolinking ${subcomando} --platform android --json`, { cwd: raiz, encoding: "utf8" }));

conferir(existsSync(path.join(raiz, "android")), "pasta android/ gerada pelo prebuild");
conferir(/^expo\.sqlite\.useSQLCipher=true$/m.test(ler("android/gradle.properties")), "SQLCipher ligado (expo.sqlite.useSQLCipher=true)");

const manifesto = ler("android/app/src/main/AndroidManifest.xml");
conferir(/android:allowBackup="false"/.test(manifesto), "backup do Android desligado (banco cifrado não vai para a nuvem sem a chave)");
const linhasPermissao = manifesto.split("\n").filter(l => l.includes("uses-permission"));
const ativa = nome => linhasPermissao.some(l => l.includes(`"android.permission.${nome}"`) && !l.includes('tools:node="remove"'));
conferir(ativa("CAMERA"), "permissão de câmera declarada");
conferir(ativa("ACCESS_FINE_LOCATION"), "permissão de localização declarada");
// WRITE_SETTINGS: o expo-brightness só mexe no brilho da janela do app, que
// não precisa dela - nunca alterar configuração do sistema do aparelho.
for (const proibida of ["RECORD_AUDIO", "SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "WRITE_SETTINGS", "READ_PHONE_STATE"]) {
  conferir(!ativa(proibida), `permissão ${proibida} removida`);
  // Ausência no manifesto principal não impede uma biblioteca de adicioná-la
  // depois. Exige também a instrução de remoção usada pelo manifest merger.
  conferir(linhasPermissao.some(l => l.includes(`"android.permission.${proibida}"`) && l.includes('tools:node="remove"')), `bloqueio de ${proibida} no manifesto mesclado`);
}

const modulosExpo = autolinking("resolve").modules.map(m => m.packageName);
for (const m of ["relogio-confiavel", "expo-sqlite", "expo-camera", "expo-secure-store", "expo-font", "expo-haptics", "expo-speech", "expo-brightness", "expo-network"]) conferir(modulosExpo.includes(m), `módulo Expo autolinkado: ${m}`);
const rn = autolinking("react-native-config").dependencies || {};
for (const m of ["react-native-fast-tflite", "react-native-nitro-modules", "react-native-safe-area-context"]) conferir(!!rn[m]?.platforms?.android, `módulo React Native autolinkado: ${m}`);

if (falhas.length) { console.error(`\n${falhas.length} verificação(ões) falharam.`); process.exit(1); }
console.log("\nPrebuild Android conferido.");
