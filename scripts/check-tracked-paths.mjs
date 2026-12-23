// Barra caminhos versionados que o Windows não consegue reproduzir.
//
// Um teste que grava em "C:/tmp/x.png" rodando em Linux cria uma pasta chamada
// "C:" dentro do repositório. No Windows, o checkout desse caminho falha ou cai
// em cima da pasta C:\tmp de quem está trabalhando.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const CARACTERE_INVALIDO = /[<>:"|?*\\\x00-\x1f]/;
const NOME_RESERVADO = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

export function caminhosInvalidosNoWindows(caminhos) {
  return caminhos.filter(caminho =>
    caminho.split('/').some(parte =>
      CARACTERE_INVALIDO.test(parte) || NOME_RESERVADO.test(parte) || /[. ]$/.test(parte)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const listar = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    .split('\0')
    .filter(Boolean);
  // No Windows o Git deixa esses caminhos fora do índice, então só o "ls-files"
  // passaria em falso: o HEAD mostra o que está de fato commitado.
  const rastreados = [...new Set([
    ...listar('ls-files', '-z'),
    ...listar('ls-tree', '-r', '-z', '--name-only', 'HEAD'),
  ])];
  const invalidos = caminhosInvalidosNoWindows(rastreados);
  if (invalidos.length) {
    console.error('Caminhos versionados que quebram o checkout no Windows:');
    for (const caminho of invalidos) console.error(`  ${caminho}`);
    console.error('Tire-os do índice com "git rm --cached". Em testes e2e, grave capturas com testInfo.outputPath().');
    process.exit(1);
  }
  console.log(`Caminhos versionados: ${rastreados.length} compatíveis com o Windows.`);
}
