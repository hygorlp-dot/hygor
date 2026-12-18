import {describe, expect, it} from 'vitest';
import {
  DEFAULT_SMOKE_COMPANIES,
  parseSmokeCompanies,
  parseSmokeEnv,
  validateSmokeConfig,
} from './smoke-post-deploy.mjs';

describe('smoke-post-deploy config', () => {
  it('usa modo local com ARCD e MRC quando SMOKE_BASE_URL não está definido', () => {
    const config = parseSmokeEnv({});
    expect(config.mode).toBe('local');
    expect(config.baseUrl).toBe('');
    expect(config.companies).toEqual(DEFAULT_SMOKE_COMPANIES);
    expect(config.port).toBe(4251);
    expect(validateSmokeConfig(config)).toEqual([]);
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
  });
});
