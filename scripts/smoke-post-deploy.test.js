import {describe, expect, it} from 'vitest';
import {
  buildSmokePlaywrightUseOptions,
  classifySmokeApiRequest,
  DEFAULT_SMOKE_COMPANIES,
  isAllowedReadOnlyApiRequest,
  parseSmokeCompanies,
  parseSmokeEnv,
  shouldAttachBypassHeader,
  validateSmokeConfig,
} from './smoke-post-deploy.mjs';

describe('smoke-post-deploy config', () => {
  it('usa modo local com ARCD e MRC quando SMOKE_BASE_URL não está definido', () => {
    const config = parseSmokeEnv({});
    expect(config.mode).toBe('local');
    expect(config.baseUrl).toBe('');
    expect(config.companies).toEqual(DEFAULT_SMOKE_COMPANIES);
    expect(config.port).toBe(4251);
    expect(config.usePreview).toBe(false);
    expect(validateSmokeConfig(config)).toEqual([]);
    expect(buildSmokePlaywrightUseOptions(config)).toEqual({
      baseURL: 'http://127.0.0.1:4251',
      screenshot: 'only-on-failure',
      trace: 'retain-on-failure',
      video: 'retain-on-failure',
    });
  });

  it('ativa preview apenas quando SMOKE_USE_PREVIEW=1 ou E2E_APP=compilado', () => {
    expect(parseSmokeEnv({}).usePreview).toBe(false);
    expect(parseSmokeEnv({SMOKE_USE_PREVIEW: '1'}).usePreview).toBe(true);
    expect(parseSmokeEnv({E2E_APP: 'compilado'}).usePreview).toBe(true);
    expect(parseSmokeEnv({SMOKE_USE_PREVIEW: '0', E2E_APP: 'dev'}).usePreview).toBe(false);
  });

  it('normaliza e remove duplicatas de SMOKE_COMPANIES', () => {
    expect(parseSmokeCompanies(' MRC , arcd , mrc ')).toEqual(['mrc', 'arcd']);
    expect(parseSmokeCompanies('')).toEqual(['arcd', 'mrc']);
  });

  it('bloqueia empresas desconhecidas em SMOKE_COMPANIES', () => {
    const config = parseSmokeEnv({SMOKE_COMPANIES: 'arcd,outra'});
    const blockers = validateSmokeConfig(config);
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toContain('outra');
  });

  it('exige SMOKE_EMAIL e SMOKE_PASSWORD no modo remoto', () => {
    const config = parseSmokeEnv({SMOKE_BASE_URL: 'https://preview.example.vercel.app/'});
    expect(config.mode).toBe('remote');
    expect(config.baseUrl).toBe('https://preview.example.vercel.app');
    const blockers = validateSmokeConfig(config);
    expect(blockers).toEqual([
      'SMOKE_EMAIL é obrigatório quando SMOKE_BASE_URL está definido.',
      'SMOKE_PASSWORD é obrigatório quando SMOKE_BASE_URL está definido.',
    ]);
  });

  it('valida URL remota inválida', () => {
    const config = parseSmokeEnv({
      SMOKE_BASE_URL: 'ftp://invalido.test',
      SMOKE_EMAIL: 'ops@marcell.test',
      SMOKE_PASSWORD: 'segredo-de-teste',
    });
    const blockers = validateSmokeConfig(config);
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toContain('SMOKE_BASE_URL inválida');
  });

  it('aceita modo remoto válido com credenciais e bypass opcional', () => {
    const config = parseSmokeEnv({
      SMOKE_BASE_URL: 'https://erp.example.vercel.app/',
      SMOKE_EMAIL: 'ops@marcell.test',
      SMOKE_PASSWORD: 'segredo-de-teste',
      SMOKE_COMPANIES: 'mrc,arcd',
      SMOKE_VERCEL_BYPASS_SECRET: 'bypass-token',
    });
    expect(config.mode).toBe('remote');
    expect(config.baseUrl).toBe('https://erp.example.vercel.app');
    expect(config.companies).toEqual(['mrc', 'arcd']);
    expect(config.bypassSecret).toBe('bypass-token');
    expect(validateSmokeConfig(config)).toEqual([]);
    expect(buildSmokePlaywrightUseOptions(config)).toEqual({
      baseURL: 'https://erp.example.vercel.app',
      screenshot: 'off',
      trace: 'off',
      video: 'off',
    });
  });

  it('envia x-vercel-protection-bypass somente para a mesma origem de SMOKE_BASE_URL', () => {
    const base = 'https://erp.example.vercel.app';
    expect(shouldAttachBypassHeader('https://erp.example.vercel.app/api/data', base, 'segredo')).toBe(true);
    expect(shouldAttachBypassHeader('https://cdn.terceiro.test/script.js', base, 'segredo')).toBe(false);
    expect(shouldAttachBypassHeader('https://erp.example.vercel.app/api/data', base, '')).toBe(false);
    expect(shouldAttachBypassHeader('url-invalida', base, 'segredo')).toBe(false);
  });

  it('aplica allowlist somente-leitura para requisições /api/**', () => {
    expect(isAllowedReadOnlyApiRequest({method: 'GET', pathname: '/api/ponto'})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'HEAD', pathname: '/api/data'})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'load'}})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'financial-company-dre-report'}})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'financial-annual-dre-report'}})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'financial-work-cost-evidence'}})).toBe(true);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/references', body: {action: 'list'}})).toBe(true);
    expect(classifySmokeApiRequest({method: 'POST', pathname: '/api/presence', body: {action: 'heartbeat'}})).toBe('ignore-background');
    expect(classifySmokeApiRequest({method: 'POST', pathname: '/api/ai-agent', body: {action: 'daily-brief'}})).toBe('ignore-background');
    expect(classifySmokeApiRequest({method: 'POST', pathname: '/api/ai-agent', body: {action: 'mutate'}})).toBe('block');
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'save'}})).toBe(false);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'operational-command'}})).toBe(false);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/data', body: {action: 'acao-desconhecida'}})).toBe(false);
    expect(isAllowedReadOnlyApiRequest({method: 'POST', pathname: '/api/upload', body: {action: 'upload'}})).toBe(false);
    expect(isAllowedReadOnlyApiRequest({method: 'DELETE', pathname: '/api/files'})).toBe(false);
  });
});
