// Somente leitura; não recebe nem retorna chave, caminho ou linhas do banco.
// Uma conexão separada SEM chave deve recusar a leitura do catálogo.
export async function verificarSQLCipher(db, abrirSemChave) {
  const resultado = { versao: null, integridade: "nao_verificada", semChave: "nao_verificada" };
  try {
    const versao = (await db.getFirstAsync("PRAGMA cipher_version"))?.cipher_version;
    if (typeof versao !== "string" || !/^\d+\.\d+\.\d+(?:[ ._-][A-Za-z0-9._-]+)*$/.test(versao) || versao.length > 64) return resultado;
    resultado.versao = versao;
    const hmac = (await db.getFirstAsync("PRAGMA cipher_use_hmac"))?.cipher_use_hmac;
    if (Number(hmac) === 1) {
      const erros = await db.getAllAsync("PRAGMA cipher_integrity_check");
      const estrutura = await db.getAllAsync("PRAGMA integrity_check");
      resultado.integridade = erros.length === 0 && estrutura.length === 1 && estrutura[0].integrity_check === "ok" ? "ok" : "falha";
    }
    let outra;
    try {
      outra = await abrirSemChave();
      await outra.getFirstAsync("SELECT count(*) AS total FROM sqlite_master");
      resultado.semChave = "permitida";
    } catch (erro) {
      resultado.semChave = /not a database|SQLITE_NOTADB|file is encrypted/i.test(String(erro?.message || "")) ? "bloqueada" : "nao_verificada";
    } finally {
      if (outra) {
        try { await outra.closeAsync(); } catch { resultado.semChave = "nao_verificada"; }
      }
    }
  } catch { /* erro técnico não vai para a tela nem impede marcação */ }
  return resultado;
}
