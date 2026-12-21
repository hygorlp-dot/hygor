import {expect, test} from '@playwright/test';
import {defaultAnnualLayout} from '../src/domains/dre/annual-statement.js';
import {
  classifySmokeApiRequest,
  parseSmokeEnv,
  shouldAttachBypassHeader,
  validateSmokeConfig,
} from '../scripts/smoke-post-deploy.mjs';

const LOCAL_PROFILE = {
  id: 'smoke-admin',
  nome: 'Administrador Smoke',
  email: 'smoke-admin@marcell.test',
  role: 'admin',
  active: true,
};

const ERROR_BOUNDARY_TITLES = [
  'Algo quebrou nesta tela',
  'Não foi possível carregar esta tela',
  'Sem conexão para abrir esta tela',
];

const COMPANY_FIXTURES = {
  arcd: {
    workName: 'ARCD · Residencial Smoke',
    equipmentName: 'Betoneira ARCD Smoke',
    employeeName: 'Operador ARCD Smoke',
    requestNumber: 'SC-ARCD-001',
    supplierName: 'Fornecedor ARCD Smoke',
    revenueCents: 150000,
  },
  mrc: {
    workName: 'MRC · Galpão Smoke',
    equipmentName: 'Andaime MRC Smoke',
    employeeName: 'Operador MRC Smoke',
    requestNumber: 'SC-MRC-001',
    supplierName: 'Fornecedor MRC Smoke',
    revenueCents: 240000,
  },
};

const CRITICAL_SCREENS = [
  {
    id: 'locacoes',
    label: 'Locações',
    group: 'Equipamentos e locações',
    item: 'Locação de equipamentos',
    verify: async page => {
      await expect(page.locator('main.arcd-main').getByRole('button', {name: /^Locações/}).first()).toBeVisible();
    },
  },
  {
    id: 'dre',
    label: 'DRE',
    group: 'Visão gerencial',
    item: 'DRE empresa',
    verify: async page => {
      await expect(page.getByRole('button', {name: 'DRE mensal e lançamentos', exact: true})).toBeVisible();
      await expect(page.getByRole('button', {name: 'DRE anual ajustável', exact: true})).toBeVisible();
    },
  },
  {
    id: 'compras',
    label: 'Compras',
    group: 'Compras e suprimentos',
    item: 'Compras',
    verify: async page => {
      await expect(page.locator('.compras-view .workspace-heading')).toBeVisible();
      await expect(page.getByRole('navigation', {name: 'Fluxo de compras'})).toBeVisible();
    },
  },
  {
    id: 'ponto',
    label: 'Ponto',
    group: 'Pessoas e terceiros',
    item: 'Gestão do ponto',
    verify: async (page, {mode, company}) => {
      await expect(page.locator('.ponto-geral')).toBeVisible();
      await expect(page.getByRole('heading', {name: 'Ponto da quinzena', exact: true})).toBeVisible();
      if (mode === 'local') {
        const current = COMPANY_FIXTURES[company];
        const other = COMPANY_FIXTURES[company === 'arcd' ? 'mrc' : 'arcd'];
        await expect(page.locator('main.arcd-main')).toContainText(current.employeeName);
        await expect(page.locator('main.arcd-main')).not.toContainText(other.employeeName);
      }
    },
  },
];

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildCompanyState(companyId) {
  const company = COMPANY_FIXTURES[companyId] ? companyId : 'arcd';
  const spec = COMPANY_FIXTURES[company];
  const workId = `obra-smoke-${company}`;
  const equipId = `eq-smoke-${company}`;
  const empId = `emp-smoke-${company}`;
  const supplierId = `forn-smoke-${company}`;
  const materialId = `mat-smoke-${company}`;
  const todayIso = new Date().toISOString().slice(0, 10);

  return {
    usuarios: [LOCAL_PROFILE],
    obras: [
      {id: workId, name: spec.workName, status: 'active', code: company.toUpperCase()},
    ],
    equipamentos: [
      {
        id: equipId,
        nome: spec.equipmentName,
        patrimonio: `EQ-${company.toUpperCase()}-01`,
        ativo: true,
        status: 'disponivel',
        quantidadeTotal: 2,
        version: 1,
        tarifas: {dia: 120},
      },
    ],
    equipmentModels: [],
    equipmentUnits: [],
    locacoesEquip: [
      {
        id: `loc-smoke-${company}`,
        equipamentoId: equipId,
        obraId: workId,
        inicio: todayIso,
        fim: '',
        quantidade: 1,
        status: 'ativa',
        lifecycleState: 'active',
        version: 1,
        tarifas: {dia: 120},
      },
    ],
    rentalChargeItems: [],
    rentalInvoices: [],
    manutencoesEquip: [],
    transferenciasEquip: [],
    equipmentUnavailability: [],
    materiais: [
      {id: materialId, codigo: `MAT-${company.toUpperCase()}`, descricao: `Cimento ${company.toUpperCase()}`, unidade: 'SC', ativo: true},
    ],
    fornecedores: [
      {id: supplierId, nome: spec.supplierName, ativo: true},
    ],
    solicitacoesCompra: [
      {
        id: `req-smoke-${company}`,
        numero: spec.requestNumber,
        obraId: workId,
        status: 'enviada',
        necessidade: todayIso,
        criadoEm: `${todayIso}T12:00:00Z`,
        solicitanteId: LOCAL_PROFILE.id,
        solicitanteNome: LOCAL_PROFILE.nome,
        prioridade: 'normal',
        itens: [
          {
            id: `ri-smoke-${company}`,
            materialId,
            descricaoRef: `Cimento ${company.toUpperCase()}`,
            unidadeRef: 'SC',
            unidadeCompra: 'SC',
            fatorConversao: 1,
            quantidade: 5,
          },
        ],
      },
    ],
    instanciasAprovacao: [],
    cotacoes: [],
    pedidos: [],
    orcamentos: [],
    budgetBaselines: [],
    movEstoque: [],
    employees: [
      {
        id: empId,
        name: spec.employeeName,
        role: 'Pedreiro',
        obra: workId,
        obraId: workId,
        active: true,
        status: 'active',
        startDate: '2025-01-01',
      },
    ],
    terceirizados: [],
    medicoesTerc: [],
    pagsTerceiros: [],
    transacoes: [],
    extratos: [],
    caixaObra: [],
    notasFiscais: [],
    comercial: {leads: []},
    attendance: {},
    attendanceLocks: {},
    unlockRequests: [],
    dailyCheckDate: '',
    changeLog: [],
    config: {
      companyId: company,
      companyName: company.toUpperCase(),
      paymentHolidays: [],
      dreAnnualLayout: defaultAnnualLayout(),
    },
  };
}

function safeRequestJson(request) {
  try {
    return request.postDataJSON?.() || {};
  } catch {
    return {};
  }
}

function safePathname(url) {
  try {
    return new URL(url).pathname;
  } catch {
    return '';
  }
}

async function setupLocalMockRoutes(page, {blockedMutations, companyLoads}) {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/**', route => {
    const request = route.request();
    const pathname = safePathname(request.url());
    const body = safeRequestJson(request);
    const decision = classifySmokeApiRequest({method: request.method(), pathname, body});
    if (decision === 'ignore-background') {
      return route.fulfill({json: {ok: true, items: [], presencas: [], reply: ''}});
    }
    if (decision !== 'allow') {
      blockedMutations.push({method: request.method(), pathname, action: body?.action || ''});
      return route.abort('blockedbyclient');
    }
    return route.fulfill({json: {ok: true, items: [], bases: [], presencas: [], connected: false, reply: ''}});
  });
  await page.route('**/api/data', route => {
    const request = route.request();
    const pathname = safePathname(request.url());
    const body = safeRequestJson(request);
    const company = COMPANY_FIXTURES[body.companyId] ? body.companyId : 'arcd';
    if (classifySmokeApiRequest({method: request.method(), pathname, body}) !== 'allow') {
      blockedMutations.push({method: request.method(), pathname, action: body?.action || '', company});
      return route.abort('blockedbyclient');
    }
    if (body.action === 'profiles') {
      return route.fulfill({json: {usuarios: [LOCAL_PROFILE], precisaSetup: false}});
    }
    if (body.action === 'load') {
      companyLoads.push(company);
    }
    if (body.action === 'financial-company-dre-report') {
      return route.fulfill({json: {ok: true, current: null, history: []}});
    }
    if (body.action === 'financial-annual-dre-report') {
      const revenue = COMPANY_FIXTURES[company].revenueCents / 100;
      const months = Array.from({length: 12}, (_, index) => ({
        receitaLocacoes: index === 0 ? revenue : 0,
        faturamentoTotal: index === 0 ? revenue : 0,
        totalCSP: 0,
        totalDespOp: 0,
        lucroLiquido: index === 0 ? revenue : 0,
      }));
      return route.fulfill({
        json: {
          ok: true,
          year: body.year || new Date().getFullYear(),
          layout: defaultAnnualLayout(),
          months,
          issues: [],
        },
      });
    }
    const state = buildCompanyState(company);
    return route.fulfill({
      json: {
        ok: true,
        precisaSetup: false,
        usuario: LOCAL_PROFILE,
        companyId: company,
        companyIsolationEnabled: true,
        data: state,
        accessToken: `smoke-access-${company}`,
        refreshToken: `smoke-refresh-${company}`,
        updatedAt: `2026-12-18T12:00:0${company === 'mrc' ? 2 : 1}Z`,
      },
    });
  });
}

async function setupRemoteGuards(page, {smoke, blockedMutations}) {
  await page.route('**/*', route => {
    const request = route.request();
    const url = request.url();
    const pathname = safePathname(url);
    if (pathname.startsWith('/api/')) {
      const body = safeRequestJson(request);
      const decision = classifySmokeApiRequest({method: request.method(), pathname, body});
      if (decision === 'ignore-background') {
        return route.abort('blockedbyclient');
      }
      if (decision !== 'allow') {
        blockedMutations.push({
          method: request.method(),
          pathname,
          action: body?.action || '',
          company: body?.companyId || '',
        });
        return route.abort('blockedbyclient');
      }
    }
    if (shouldAttachBypassHeader(url, smoke.baseUrl, smoke.bypassSecret)) {
      return route.continue({
        headers: {
          ...request.headers(),
          'x-vercel-protection-bypass': smoke.bypassSecret,
        },
      });
    }
    return route.continue();
  });
}

async function openSidebarItem(page, group, item) {
  const sidebar = page.locator('.arcd-sidebar');
  await expect(sidebar).toBeVisible();
  const groupButton = sidebar.locator('.nav-grp-hd')
    .filter({hasText: new RegExp(`^${escapeRegex(group)}`)});
  await expect(groupButton, `grupo do menu "${group}"`).toBeVisible();
  const body = groupButton.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
  if (!await body.isVisible()) {
    await groupButton.click();
  }
  const navItem = body.locator('.nav-item')
    .filter({hasText: new RegExp(`^${escapeRegex(item)}$`)});
  await expect(navItem, `item do menu "${group} > ${item}"`).toBeVisible();
  await navItem.click();
}

async function assertScreenHealthy(page, {company, screenLabel, pageErrors, serverErrors}) {
  const main = page.locator('main.arcd-main');
  await expect(main, `[${company.toUpperCase()} · ${screenLabel}] área principal visível`).toBeVisible();
  for (const title of ERROR_BOUNDARY_TITLES) {
    await expect(
      page.getByText(title, {exact: true}),
      `[${company.toUpperCase()} · ${screenLabel}] tela não deve exibir "${title}"`,
    ).toHaveCount(0);
  }
  await expect
    .poll(
      async () => ((await main.innerText()).trim().length),
      {message: `[${company.toUpperCase()} · ${screenLabel}] conteúdo principal não deve estar em branco`},
    )
    .toBeGreaterThan(20);
  expect(pageErrors, `[${company.toUpperCase()} · ${screenLabel}] sem pageerror`).toEqual([]);
  expect(serverErrors, `[${company.toUpperCase()} · ${screenLabel}] sem erro HTTP 5xx`).toEqual([]);
}

test('smoke pós-deploy: MRC e ARCD abrem Locações, DRE, Compras e Ponto sem erros', async ({page}) => {
  const smoke = parseSmokeEnv(process.env);
  const blockers = validateSmokeConfig(smoke);
  expect(blockers, `Configuração de smoke inválida:\n- ${blockers.join('\n- ')}`).toEqual([]);

  const pageErrors = [];
  const serverErrors = [];
  const blockedMutations = [];
  const companyLoads = [];

  page.on('pageerror', error => {
    pageErrors.push(error?.message || String(error));
  });
  page.on('response', response => {
    if (response.status() >= 500) {
      serverErrors.push(`${response.request().method()} ${response.url()} -> ${response.status()}`);
    }
  });

  if (smoke.mode === 'local') {
    await setupLocalMockRoutes(page, {blockedMutations, companyLoads});
  } else {
    await setupRemoteGuards(page, {smoke, blockedMutations});
  }

  await page.goto('/', {waitUntil: 'domcontentloaded'});
  await page.locator('#login-email').fill(smoke.mode === 'remote' ? smoke.email : LOCAL_PROFILE.email);
  await page.locator('#login-senha').fill(smoke.mode === 'remote' ? smoke.password : 'smoke-local-only');
  await page.getByRole('button', {name: 'Acessar central MARCELL', exact: true}).click();

  await expect(page.locator('.arcd-app-shell')).toBeVisible();
  await expect(page.locator('.arcd-sidebar')).toBeVisible();

  const companySelector = page.getByRole('combobox', {name: 'Empresa', exact: true});
  await expect(companySelector, 'seletor de empresa visível para alternar entre ARCD e MRC').toBeVisible();

  for (const company of smoke.companies) {
    await test.step(`Empresa ${company.toUpperCase()}`, async () => {
      if (await companySelector.inputValue() !== company) {
        const loadResponsePromise = page.waitForResponse(response => {
          const req = response.request();
          if (req.method() !== 'POST' || !response.url().includes('/api/data')) return false;
          try {
            const body = req.postDataJSON?.() || {};
            return body.action === 'load' && body.companyId === company;
          } catch {
            return false;
          }
        });
        await companySelector.selectOption(company);
        const loadResponse = await loadResponsePromise;
        expect(
          loadResponse.status(),
          `troca para ${company.toUpperCase()} (POST /api/data action=load) deve responder HTTP 200`,
        ).toBe(200);
      }
      await expect(companySelector).toHaveValue(company);

      for (const screen of CRITICAL_SCREENS) {
        await test.step(`${company.toUpperCase()} · ${screen.label}`, async () => {
          await openSidebarItem(page, screen.group, screen.item);
          await screen.verify(page, {mode: smoke.mode, company});
          await assertScreenHealthy(page, {
            company,
            screenLabel: screen.label,
            pageErrors,
            serverErrors,
          });
        });
      }
    });
  }

  expect(blockedMutations, 'smoke pós-deploy deve ser estritamente somente leitura').toEqual([]);
  if (smoke.mode === 'local') {
    for (const company of smoke.companies) {
      if (company !== 'arcd') {
        expect(companyLoads, `empresa ${company.toUpperCase()} deve ter disparado carga própria`).toContain(company);
      }
    }
  }

  expect(pageErrors).toEqual([]);
  expect(serverErrors).toEqual([]);
});
