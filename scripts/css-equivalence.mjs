#!/usr/bin/env node
// Fotografa os estilos calculados do app compilado, tela por tela, para provar
// que uma reorganização de CSS (camadas, retirada de !important) não muda nada
// na tela. Uso:
//   node scripts/css-equivalence.mjs capture --dist dist --out /tmp/antes
//   node scripts/css-equivalence.mjs compare /tmp/antes /tmp/depois
// A captura entra com um perfil fictício e dados de exemplo locais (a API é
// simulada no navegador, nada sai da máquina) e percorre todas as abas do
// menu nos temas habilitados, em 1440 px e 390 px. Com --states, também lê cada
// elemento clicável com hover e foco forçados (só em 1440 px). Com --print, lê cada tela também
// em modo de impressão, onde as regras de "@media screen" não valem. Com --selectors <lista.json>,
// grava em coverage.json.txt quais seletores da lista acharam algum elemento.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const PROPS = [
  "display","position","box-sizing","width","height","min-height","padding-top","padding-right","padding-bottom","padding-left",
  "margin-top","margin-right","margin-bottom","margin-left","gap","row-gap","column-gap","flex-direction","flex-wrap","align-items","justify-content",
  "grid-template-columns","color","background-color","background-image","border-top-width","border-right-width","border-bottom-width","border-left-width",
  "border-top-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-bottom-right-radius",
  "box-shadow","outline-style","outline-color","outline-width","opacity","visibility","overflow-x","overflow-y","z-index",
  "font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-transform","text-align","text-decoration-line","white-space",
  "cursor","transform","filter","backdrop-filter","fill","stroke",
];

const PROFILE = { id:"qa-admin", nome:"Administrador QA", email:"qa-admin@arcd.test", role:"admin", active:true };
const STATE = {
  usuarios:[PROFILE],
  obras:[{id:"obra-qa",name:"Residencial Alameda",status:"active"}],
  equipamentos:[{id:"eq-qa",nome:"Betoneira QA",patrimonio:"EQ-QA",ativo:true,status:"disponivel",quantidadeTotal:2,version:1,tarifas:{dia:100}}],
  locacoesEquip:[{id:"rental-qa",equipamentoId:"eq-qa",obraId:"obra-qa",inicio:"2026-09-01",fim:"",quantidade:1,status:"ativa",lifecycleState:"active",version:1,tarifas:{dia:100}}],
  orcamentos:[{id:"orc-qa",obraId:"obra-qa",versionStatus:"rascunho",updatedAt:"2026-07-29T12:00:00.000Z",
    etapas:[{id:"etapa-qa",nome:"Fundações",parentId:"",ordem:1}],itens:[{id:"item-qa",etapaId:"etapa-qa",descricao:"Concreto",quantidade:10,precoUnit:500}]}],
  employees:[{id:"employee-qa",name:"Funcionário Exemplo",obraId:"obra-qa",status:"active"}],
  terceirizados:[{id:"terc-qa",prestadorId:"prov-qa",name:"Elétrica Modelo",specialty:"eletricista",obraId:"obra-qa",contractValue:3500,weeklyRate:0,situacao:"andamento",active:true,documentos:[],etapas:[]}],
  transacoes:[{id:"tr-qa",data:"2026-07-22",descricao:"Pagamento fornecedor exemplo",valor:-2450,status:"pendente",extratoId:"ext-qa"}],
  extratos:[{id:"ext-qa",arquivo:"Extrato exemplo.ofx",status:"ativo"}],
  comercial:{leads:[{id:"lead-qa",nome:"Cliente Exemplo",tipoPessoa:"PF",cidade:"Caruaru",origem:"Site",responsavelId:PROFILE.id,etapa:"novo",status:"ativo",historico:[],documentos:[]}]},
  attendance:{}, attendanceLocks:{}, unlockRequests:[], dailyCheckDate:"", changeLog:[], config:{paymentHolidays:[]},
};

const MIME = {".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".woff2":"font/woff2",".json":"application/json",".ico":"image/x-icon"};

async function serve(dist) {
  const root = resolve(dist);
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = join(root, path);
    if (!file.startsWith(root) || !existsSync(file) || path.endsWith("/")) file = join(root, "index.html");
    try { res.writeHead(200, {"content-type": MIME[extname(file)] || "application/octet-stream"}); res.end(await readFile(file)); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

async function mockApi(page) {
  await page.route("**/api/**", route => route.fulfill({ json:{ok:true,status:200,presencas:[],reply:""} }));
  await page.route("**/api/data", route => {
    const body = route.request().postDataJSON?.() || {};
    if (body.action === "profiles") return route.fulfill({json:{usuarios:[PROFILE],precisaSetup:false}});
    if (body.action === "auth-refresh") return route.fulfill({json:{accessToken:"qa",refreshToken:"qa"}});
    return route.fulfill({json:{ok:true,accessToken:"qa",refreshToken:"qa",usuario:PROFILE,data:STATE,updatedAt:"2026-07-27T00:00:00.000Z"}});
  });
}

const settle = page => page.evaluate(() => new Promise(ok => {
  document.getAnimations?.().forEach(a => { try { a.finish(); } catch { /* infinita */ } });
  requestAnimationFrame(() => requestAnimationFrame(ok));
}));

async function snapshot(page) {
  return page.evaluate(props => {
    const out = {};
    const keyOf = el => {
      const parts = [];
      for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
        let i = 1; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
        parts.unshift(`${n.tagName.toLowerCase()}${i > 1 ? `:${i}` : ""}`);
      }
      return parts.join(">");
    };
    const pick = (el, pseudo) => {
      const cs = getComputedStyle(el, pseudo);
      if (pseudo && (cs.content === "none" || cs.content === "normal")) return null;
      const row = {}; for (const p of props) row[p] = cs.getPropertyValue(p).replaceAll(location.origin, "");
      if (pseudo) row.content = cs.content;
      return row;
    };
    const all = [document.documentElement, ...document.querySelectorAll("body *")];
    for (const el of all) {
      if (el.closest("script,style,noscript,template")) continue;
      const r = el.getBoundingClientRect();
      if (el !== document.documentElement && r.width === 0 && r.height === 0) continue;
      const key = el === document.documentElement ? "html" : keyOf(el);
      out[key] = pick(el);
      for (const pseudo of ["::before", "::after", "::placeholder"]) {
        const row = pick(el, pseudo); if (row) out[`${key}${pseudo}`] = row;
      }
    }
    return out;
  }, PROPS);
}

// Transições e animações desligadas só durante a leitura de estados e de impressão: o valor
// precisa ser o final, não o do meio da transição (senão duas capturas iguais divergem).
const freeze = page => page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" }).then(h => h.evaluate(el => el.setAttribute("data-css-equivalence", "")));
const unfreeze = page => page.evaluate(() => document.querySelector("style[data-css-equivalence]")?.remove());

// Estados de interação: força :hover, :focus e :focus-visible (como o DevTools faz) em cada
// elemento clicável e lê os estilos de novo. Só no desktop, onde há ponteiro.
const INTERACTIVE = "a[href],button,input,select,textarea,summary,label,[role=button],[role=tab],[role=menuitem],[tabindex]";
async function snapshotStates(page, cdp) {
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: INTERACTIVE });
  const out = {};
  await freeze(page);
  for (const nodeId of nodeIds) {
    await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["hover", "focus", "focus-visible", "focus-within"] });
    const { object } = await cdp.send("DOM.resolveNode", { nodeId });
    const { result } = await cdp.send("Runtime.callFunctionOn", { objectId: object.objectId, returnByValue: true, arguments: [{ value: PROPS }],
      functionDeclaration: `function(props){ const r=this.getBoundingClientRect(); if(!r.width&&!r.height) return null;
        const parts=[]; for(let n=this;n&&n.nodeType===1&&n!==document.documentElement;n=n.parentElement){let i=1;for(let s=n.previousElementSibling;s;s=s.previousElementSibling)if(s.tagName===n.tagName)i++;parts.unshift(n.tagName.toLowerCase()+(i>1?":"+i:""));}
        const cs=getComputedStyle(this),row={};for(const p of props)row[p]=cs.getPropertyValue(p).replaceAll(location.origin,"");return [parts.join(">")+"::estado",row]; }` });
    await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
    await cdp.send("Runtime.releaseObject", { objectId: object.objectId });
    if (result.value) out[result.value[0]] = result.value[1];
  }
  await unfreeze(page);
  return out;
}

async function capture({ dist, out, themes, chrome, selectors, states, print }) {
  const wanted = selectors ? JSON.parse(await readFile(selectors, "utf8")) : null;
  const covered = new Set();
  const { chromium } = await import("@playwright/test");
  const { server, url } = await serve(dist);
  const browser = await chromium.launch({ executablePath: chrome || process.env.CHROME_PATH || undefined });
  await mkdir(out, { recursive: true });
  const viewports = [{ name:"1440", width:1440, height:1000 }, { name:"390", width:390, height:844, isMobile:true, hasTouch:true }];
  let tabs = null;
  try {
    for (const theme of themes) for (const vp of viewports) {
      const context = await browser.newContext({ viewport:{width:vp.width,height:vp.height}, isMobile:!!vp.isMobile, hasTouch:!!vp.hasTouch,
        deviceScaleFactor:1, reducedMotion:"reduce", timezoneId:"America/Recife", locale:"pt-BR" });
      await context.addInitScript(([t]) => { localStorage.setItem("arcd-theme", t); localStorage.setItem("arcd-density", "compact"); }, [theme]);
      // Relógio fixo: datas e "há X dias" não variam entre a captura de antes e a de depois.
      await context.addInitScript(() => { const fixed = new Date("2026-12-01T12:00:00-03:00").getTime(); const D = Date;
        globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } }; });
      const page = await context.newPage();
      const cdp = states ? await context.newCDPSession(page) : null;
      if (cdp) { await cdp.send("DOM.enable"); await cdp.send("CSS.enable"); }
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await mockApi(page);
      await page.goto(url + "/");
      await page.locator("#login-email").fill(PROFILE.email);
      await page.locator("#login-senha").fill("senha-local");
      await page.getByRole("button", { name:"Acessar central MARCELL" }).click();
      await page.locator("main.arcd-main").waitFor();
      // Abre todos os grupos do menu lateral em toda captura, para o menu ficar igual em
      // qualquer tema e em qualquer ordem de temas.
      for (const grp of await page.locator(".arcd-sidebar .nav-grp-hd").all()) {
        if (!await grp.isVisible().catch(() => false)) continue;
        const body = grp.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
        if (!await body.isVisible().catch(() => false)) await grp.click();
      }
      if (!tabs) {
        // Descobre as abas pelo menu lateral (desktop) e guarda o endereço de cada uma.
        tabs = [];
        for (const item of await page.locator(".arcd-sidebar .nav-item").all()) {
          if (!await item.isVisible()) continue;
          await item.click(); await settle(page);
          const hash = await page.evaluate(() => location.hash);
          if (hash.startsWith("#/") && !tabs.includes(hash)) tabs.push(hash);
        }
      }
      const result = {};
      for (const hash of tabs) {
        await page.evaluate(h => { location.hash = h; }, hash);
        await page.waitForFunction(h => location.hash === h, hash);
        await page.waitForTimeout(400); await settle(page);
        result[hash] = await snapshot(page);
        if (states && !vp.isMobile) Object.assign(result[hash], await snapshotStates(page, cdp));
        if (print) {
          await freeze(page); await page.emulateMedia({ media: "print" }); await settle(page);
          for (const [key, row] of Object.entries(await snapshot(page))) result[hash][`${key}::impressão`] = row;
          await page.emulateMedia({ media: "screen" }); await unfreeze(page); await settle(page);
        }
        if (wanted) for (const sel of await page.evaluate(list => list.filter(sel => {
          // Pseudoelementos e estados de interação não entram em querySelector: confere o elemento-base.
          const base = sel.replace(/::?(before|after|placeholder|backdrop|marker|selection|file-selector-button|-webkit-[a-z-]+)\b/g, "");
          try { return !!document.querySelector(base || "*"); } catch { return false; }
        }), wanted)) covered.add(sel);
      }
      await writeFile(join(out, `${theme}-${vp.name}.json`), JSON.stringify({ tabs, errors, result }));
      console.log(`${theme} ${vp.name}: ${tabs.length} telas, ${Object.values(result).reduce((n, r) => n + Object.keys(r).length, 0)} elementos, ${errors.length} erros`);
      await context.close();
    }
    if (wanted) await writeFile(join(out, "coverage.json.txt"), JSON.stringify([...covered]));
  } finally { await browser.close(); server.close(); }
}

// Propriedades que não aparecem na tela: cor de borda sem espessura e contorno desligado.
const invisible = (row, prop) => {
  const side = prop.match(/^border-(top|right|bottom|left)-color$/)?.[1];
  if (side) return row[`border-${side}-width`] === "0px";
  if (prop === "outline-color" || prop === "outline-width") return row["outline-style"] === "none";
  return false;
};

async function compare(a, b) {
  let total = 0, changed = 0; const samples = [];
  for (const file of (await readdir(a)).filter(f => f.endsWith(".json"))) {
    const A = JSON.parse(await readFile(join(a, file), "utf8")), B = JSON.parse(await readFile(join(b, file), "utf8"));
    for (const hash of A.tabs) {
      const x = A.result[hash] || {}, y = B.result?.[hash] || {};
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
        total++;
        if (!x[key] || !y[key]) { changed++; samples.push(`${file} ${hash} ${key}: ${x[key] ? "sumiu" : "apareceu"}`); continue; }
        const diff = Object.keys(x[key]).filter(p => x[key][p] !== y[key][p] && !(invisible(x[key], p) && invisible(y[key], p)));
        if (diff.length) { changed++; samples.push(`${file} ${hash} ${key}: ${diff.map(p => `${p} ${x[key][p]} → ${y[key][p]}`).join("; ")}`); }
      }
    }
  }
  console.log(`${total} elementos comparados, ${changed} diferentes.`);
  for (const s of samples.slice(0, Number(process.env.LIMIT || 60))) console.log(" -", s.slice(0, 400));
  process.exitCode = changed ? 1 : 0;
}

const [cmd, ...rest] = process.argv.slice(2);
const opt = name => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
if (cmd === "capture") await capture({ dist: opt("--dist") || "dist", out: opt("--out"), chrome: opt("--chrome"),
  themes: (opt("--themes") || "marcell,noite,vidro").split(","), selectors: opt("--selectors"), states: rest.includes("--states"), print: rest.includes("--print") });
else if (cmd === "compare") await compare(rest[0], rest[1]);
else { console.error("Uso: capture --dist <pasta> --out <pasta> | compare <antes> <depois>"); process.exitCode = 2; }
