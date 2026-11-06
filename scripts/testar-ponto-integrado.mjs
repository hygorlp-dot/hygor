// Não usar worker permanente ou banco externo. A suíte cria somente fixtures locais.
import { spawnSync } from "node:child_process";
if (!process.env.PONTO_INTEGRACAO_PYTHON) {
  process.stderr.write("Defina PONTO_INTEGRACAO_PYTHON com o Python do venv de teste, instalado com scripts/ponto-assinatura/requirements.txt.\n");
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "server/ponto-eletronico/fiscal/integracao-local.test.js", "server/ponto-eletronico/fiscal/comprovante-prontidao.test.js"], { stdio: "inherit", windowsHide: true });
  process.exitCode = result.status ?? 1;
}
