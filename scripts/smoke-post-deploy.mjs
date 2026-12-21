import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const DEFAULT_SMOKE_COMPANIES = ['arcd', 'mrc'];
export const SUPPORTED_SMOKE_COMPANIES = ['arcd', 'mrc'];

export const READ_ONLY_DATA_ACTIONS = new Set([
  'profiles',
  'auth-login',
  'auth-refresh',
  'auth-logout',
  'load',
  'persistence-health',
  'list-quinzena-archives',
  'obras-custo-acumulado',
  'labor-projection-report',
  'financial-work-cost-evidence',
]);

const FINANCIAL_REPORT_ACTION_RE = /^financial-[a-z0-9-]+-report$/;

const READ_ONLY_AUXILIARY_POST_ACTIONS = {
  '/api/references': new Set(['list']),
};

const BACKGROUND_IGNORED_POST_ACTIONS = {
  '/api/presence': new Set(['chat-list', 'heartbeat', 'offline']),
  '/api/ai-agent': new Set(['daily-brief']),
};

export function isAllowedReadOnlyDataAction(action) {
  const normalized = String(action ?? '').trim();
  if (!normalized) return false;
  return READ_ONLY_DATA_ACTIONS.has(normalized) || FINANCIAL_REPORT_ACTION_RE.test(normalized);
}

export function classifySmokeApiRequest({method, pathname, body = null}) {
  const upperMethod = String(method ?? '').toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD') return 'allow';
  if (upperMethod === 'POST') {
    const action = String(body?.action ?? '').trim();
    if (pathname === '/api/data') {
      return isAllowedReadOnlyDataAction(action) ? 'allow' : 'block';
    }
    if (READ_ONLY_AUXILIARY_POST_ACTIONS[pathname]?.has(action)) {
      return 'allow';
    }
    if (BACKGROUND_IGNORED_POST_ACTIONS[pathname]?.has(action)) {
      return 'ignore-background';
    }
  }
  return 'block';
}

export function isAllowedReadOnlyApiRequest(request) {
  return classifySmokeApiRequest(request) === 'allow';
}

export function shouldAttachBypassHeader(requestUrl, baseUrl, bypassSecret) {
  if (!String(bypassSecret ?? '').trim() || !String(baseUrl ?? '').trim()) return false;
  try {
    return new URL(requestUrl).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

export function parseSmokeCompanies(rawValue) {
  const raw = String(rawValue ?? '').trim();
  if (!raw) return [...DEFAULT_SMOKE_COMPANIES];
  const seen = new Set();
  const companies = [];
  for (const part of raw.split(',')) {
    const normalized = part.trim().toLowerCase();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    companies.push(normalized);
  }
  return companies;
}

export function parseSmokeEnv(env = process.env) {
  const baseUrl = String(env.SMOKE_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const mode = baseUrl ? 'remote' : 'local';
  const email = String(env.SMOKE_EMAIL ?? '').trim();
  const password = String(env.SMOKE_PASSWORD ?? '');
  const companies = parseSmokeCompanies(env.SMOKE_COMPANIES);
  const bypassSecret = String(env.SMOKE_VERCEL_BYPASS_SECRET ?? '').trim();
  const port = Number(env.SMOKE_PORT || 4251);
  const usePreview = env.SMOKE_USE_PREVIEW === '1' || env.E2E_APP === 'compilado';
  return {
    mode,
    baseUrl,
    email,
    password,
    companies,
    bypassSecret,
    port,
    usePreview,
  };
}

export function buildSmokePlaywrightUseOptions(config) {
  const isRemote = config.mode === 'remote';
  return {
    baseURL: isRemote ? config.baseUrl : `http://127.0.0.1:${config.port}`,
    screenshot: isRemote ? 'off' : 'only-on-failure',
    trace: isRemote ? 'off' : 'retain-on-failure',
    video: isRemote ? 'off' : 'retain-on-failure',
  };
}

export function validateSmokeConfig(config) {
  const blockers = [];
  if (!Array.isArray(config.companies) || config.companies.length === 0) {
    blockers.push('SMOKE_COMPANIES precisa informar ao menos uma empresa válida (arcd, mrc).');
  } else {
    const invalid = config.companies.filter(company => !SUPPORTED_SMOKE_COMPANIES.includes(company));
    if (invalid.length) {
      blockers.push(`Empresas desconhecidas em SMOKE_COMPANIES: ${invalid.join(', ')}. Use apenas: ${SUPPORTED_SMOKE_COMPANIES.join(', ')}.`);
    }
  }

  if (config.mode === 'remote') {
    let parsedUrl = null;
    try {
      parsedUrl = new URL(config.baseUrl);
    } catch {
      parsedUrl = null;
    }
    if (!parsedUrl || !['http:', 'https:'].includes(parsedUrl.protocol)) {
      blockers.push(`SMOKE_BASE_URL inválida: "${config.baseUrl}". Informe uma URL completa com http:// ou https://.`);
    }
    if (!config.email) {
      blockers.push('SMOKE_EMAIL é obrigatório quando SMOKE_BASE_URL está definido.');
    }
    if (!config.password) {
      blockers.push('SMOKE_PASSWORD é obrigatório quando SMOKE_BASE_URL está definido.');
    }
  } else if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    blockers.push(`SMOKE_PORT inválida: "${config.port}".`);
  }

  return blockers;
}

function isMainModule() {
  const currentFile = fileURLToPath(import.meta.url);
  return Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(currentFile);
}

if (isMainModule()) {
  const config = parseSmokeEnv(process.env);
  const blockers = validateSmokeConfig(config);
  if (blockers.length) {
    console.error('Smoke test pós-deploy bloqueado:\n- ' + blockers.join('\n- '));
    console.error('\nExemplos de uso:');
    console.error('  Local (fixture MRC + ARCD): npm run smoke:post-deploy');
    console.error('  Pós-deploy (URL real): SMOKE_BASE_URL=https://seu-deploy.vercel.app SMOKE_EMAIL=... SMOKE_PASSWORD=... npm run smoke:post-deploy');
    process.exit(1);
  }

  const playwrightCli = path.resolve(process.cwd(), 'node_modules/@playwright/test/cli.js');
  if (!existsSync(playwrightCli)) {
    console.error('Playwright não encontrado em node_modules/@playwright/test/cli.js. Rode npm ci antes de executar o smoke test.');
    process.exit(1);
  }

  const targetSummary = config.mode === 'remote'
    ? `URL publicada (${config.baseUrl})`
    : `servidor local (porta ${config.port}, fixture MRC + ARCD)`;
  console.log(`Executando smoke pós-deploy [${config.companies.map(c => c.toUpperCase()).join(', ')}] em ${targetSummary}...`);

  const extraArgs = process.argv.slice(2);
  const result = spawnSync(
    process.execPath,
    [playwrightCli, 'test', '--config', 'playwright.smoke-post-deploy.config.mjs', ...extraArgs],
    {stdio: 'inherit', env: process.env},
  );
  process.exit(result.status ?? 1);
}
