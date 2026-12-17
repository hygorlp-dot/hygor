import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function assertReleaseTarget({projectRef,supabaseUrl,databaseUrl}={}) {
  if (!/^[a-z]{20}$/.test(projectRef || "")) throw new Error("Informe a referência do projeto confirmado.");
  const api = new URL(supabaseUrl);
  const db = new URL(databaseUrl);
  const direct = db.hostname === "db." + projectRef + ".supabase.co" && db.username === "postgres";
  const pool = /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(db.hostname) && db.username === "postgres." + projectRef;
  if (api.origin !== "https://" + projectRef + ".supabase.co" || !["postgres:", "postgresql:"].includes(db.protocol) ||
      (!direct && !pool) || (db.port && db.port !== "5432") || db.pathname !== "/postgres" || db.search || db.hash) {
    throw new Error("URL ou conexão não corresponde ao projeto Supabase confirmado.");
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , confirmation, projectRef, ...extra] = process.argv;
  if (confirmation !== "--projeto" || extra.length) throw new Error("Use npm run release:migrate -- --projeto <referência>");
  try { assertReleaseTarget({projectRef,supabaseUrl:process.env.SUPABASE_URL,databaseUrl:process.env.POSTGRES_URL_NON_POOLING}); }
  catch { throw new Error("Destino de migração ausente, inválido ou divergente do projeto confirmado."); }
  if (!process.env.npm_execpath) throw new Error("Execute pelo comando npm documentado.");
  const result = spawnSync(process.execPath, [process.env.npm_execpath, "run", "release:migrate:steps"], {
    stdio:"inherit", env:{...process.env,VERCEL_ENV:"production"},
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
