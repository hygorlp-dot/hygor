// @vitest-environment node
import { describe, expect, it } from "vitest";
import { montarDiagnostico, estadoReferenciaHora, secoesDoDiagnostico } from "./diagnostico.js";
import { IDADE_MAXIMA_REFERENCIA_MS, estadoDaReferencia } from "../../../../src/domains/ponto-eletronico/relogio.js";
import { amostraDeCalibracao, relatorioCalibracao, varrerLimiares } from "./relatorio-calibracao.js";
import { PARAMETROS_FACIAIS } from "./calibracao.js";
import { LIMIAR_RECONHECIMENTO, MARGEM_SOBRE_SEGUNDO, BLAZEFACE, identificar } from "./rosto.js";
import { montarCorpoSincronizacao } from "./sincronizacao.js";

describe("diagnóstico do aparelho", () => {
  const entrada = {
    app: { versao: "1.0.0", build: "4", commit: "abc1234" },
    aparelho: { plataforma: "android", marca: "samsung", modelo: "SM-A155M", android: "14" },
    sessao: { nome: "Portaria", token: "TOKEN-SECRETO", dispositivoId: "d", obra: { nome: "W1-22" } },
    contagem: { pendentes: 3, fotos: 2, fotosComProblema: 1 },
    ultimaSincronizacao: { em: Date.parse("2026-10-01T13:00:00Z"), ok: true, ultimoOkEm: Date.parse("2026-10-01T13:00:00Z") },
    modelos: { estado: "ok" }, hora: { horaConfiavel: true, relogioAlterado: false }, gps: { estado: "ok" },
  };

  it("traz o que o suporte precisa", () => {
    const d = Object.fromEntries(montarDiagnostico(entrada).map(i => [i.rotulo, i.valor]));
    expect(d).toMatchObject({
      "Versão do app": "1.0.0", "Build (versionCode)": "4", Commit: "abc1234", Plataforma: "android", Android: "14",
      Aparelho: "samsung SM-A155M", "Batidas a enviar": "3", "Fotos a enviar": "2", "Fotos com problema": "1",
      "Reconhecimento facial": "carregado", "Referência de hora": "referência temporal válida", GPS: "ok", Obra: "W1-22",
    });
    expect(d["Última sincronização"]).toMatch(/01\/10\/2026/);
  });

  it("seções do suporte: Aplicativo, Aparelho, Sincronização, REP-P, Hora, Modelos (nessa ordem)", () => {
    const secoes = secoesDoDiagnostico(montarDiagnostico({ ...entrada, rep: { versao: "0.2.0-tecnica" }, modelos: { estado: "ok", detector: "BlazeFace (frente)", identidade: "mobilefacenet-192-apache2", cargaMs: 812 } }));
    expect(secoes.map(s => s.titulo).slice(0, 6)).toEqual(["Aplicativo", "Aparelho", "Sincronização", "REP-P", "Hora", "Modelos"]);
    const porSecao = Object.fromEntries(secoes.map(s => [s.titulo, s.itens.map(i => i.rotulo)]));
    expect(porSecao.Sincronização).toEqual(expect.arrayContaining(["Último envio com sucesso", "Batidas a enviar", "Fotos a enviar"]));
    expect(porSecao["REP-P"]).toEqual(expect.arrayContaining(["Estabelecimento", "Sequência local (último registro)", "Último NSR recebido da ARP", "ARP"]));
    expect(porSecao.Hora).toEqual(expect.arrayContaining(["Estado da referência", "Última validação da hora", "Fonte de hora do servidor"]));
    expect(porSecao.Modelos).toEqual(expect.arrayContaining(["Modelo detector", "Modelo de identidade"]));
    expect(secoes.find(s => s.titulo === "Outros")).toBeUndefined();
    const d = Object.fromEntries(secoes.flatMap(s => s.itens).map(i => [i.rotulo, i.valor]));
    expect(d["Modelo detector"]).toBe("BlazeFace (frente) · SHA-256 conferido");
    expect(d["Carga dos modelos"]).toBe("812 ms");
  });

  it("versões de release separadas: app, software REP (técnica), versionCode, commit, perfil e data do build", () => {
    const d = Object.fromEntries(montarDiagnostico({ ...entrada, app: { versao: "1.1.0", build: "23", commit: "abc1234", perfil: "piloto", buildEm: "2026-10-04T12:00:00.000Z" }, rep: { versao: "0.2.0-tecnica" }, fuso: "America/Recife" }).map(i => [i.rotulo, i.valor]));
    expect(d).toMatchObject({ "Versão do app": "1.1.0", "Versão do software REP": "0.2.0-tecnica · técnica, difere da registrada no INPI", "Build (versionCode)": "23", Commit: "abc1234", "Perfil do build": "piloto" });
    expect(d["Data do build"]).toMatch(/04\/10\/2026/);
    // Nunca afirma registro formal.
    expect(d["Situação formal REP-P"]).toMatch(/não é REP-P registrado/);
  });

  it("ARP no diagnóstico: aceitando, aguardando vínculo ou cadeia divergente", () => {
    const arp = (sinc, fiscal = {}) => Object.fromEntries(montarDiagnostico({ ultimaSincronizacao: sinc, fiscal }).map(i => [i.rotulo, i.valor])).ARP;
    expect(arp({ ok: true }, { ultimoNsr: 41 })).toBe("aceitando eventos");
    expect(arp({ ok: true, aguardandoEstabelecimento: true })).toMatch(/aguardando vínculo/);
    expect(arp({ ok: false, cadeiaDivergente: true })).toMatch(/divergente/);
  });

  it("nunca inclui token, PIN, CPF, vetor ou foto, mesmo se vierem na entrada", () => {
    const texto = JSON.stringify(montarDiagnostico({ ...entrada, cadastro: { biometrias: [{ vetor: [0.1, 0.2] }] }, pin: "2468", cpf: "12345678909" }));
    for (const proibido of ["TOKEN-SECRETO", "2468", "12345678909", "vetor", "0.1", "base64", "pinHash"]) expect(texto).not.toContain(proibido);
  });

  it("estado da referência de hora (nunca afirma sincronismo com a HLB)", () => {
    expect(estadoReferenciaHora({ horaConfiavel: false, motivo: "aparelho reiniciou desde a última sincronização" })).toMatch(/reiniciou/);
    expect(estadoReferenciaHora({ horaConfiavel: true, relogioAlterado: true })).toMatch(/diferente/);
    expect(estadoReferenciaHora(null)).toBe("desconhecido");
    expect(JSON.stringify(montarDiagnostico({ hora: { horaConfiavel: true } }))).not.toMatch(/HLB|Hora Legal|sincronizad/i);
  });

  it("diagnóstico mostra última validação, idade e estado da referência", () => {
    const ref = { servidorMs: Date.parse("2026-10-01T10:00:00Z"), monotonicoMs: 1000, bootId: "b", fonte: "host" };
    const itens = Object.fromEntries(montarDiagnostico({ referencia: estadoDaReferencia({ referencia: ref, monotonicoMs: 1000 + 3 * 3_600_000, bootId: "b" }) }).map(i => [i.rotulo, i.valor]));
    expect(itens).toMatchObject({ "Estado da referência": "válida", "Idade da referência": "3 h" });
    expect(itens["Última validação da hora"]).toMatch(/01\/10\/2026/);
    expect(Object.fromEntries(montarDiagnostico({}).map(i => [i.rotulo, i.valor]))["Estado da referência"]).toBe("desconhecido");
  });

  it("estados da referência: nunca validada, válida, próxima do vencimento, expirada, inválida após reinício", () => {
    const ref = { servidorMs: 1_000_000, monotonicoMs: 0, bootId: "b" };
    const em = ms => estadoDaReferencia({ referencia: ref, monotonicoMs: ms, bootId: "b" }).estado;
    expect(estadoDaReferencia({ referencia: null, monotonicoMs: 0, bootId: "b" }).estado).toBe("nunca_validada");
    expect(em(IDADE_MAXIMA_REFERENCIA_MS * 0.5)).toBe("valida");
    expect(em(IDADE_MAXIMA_REFERENCIA_MS * 0.9)).toBe("proxima_do_vencimento");
    expect(em(IDADE_MAXIMA_REFERENCIA_MS + 1)).toBe("expirada");
    expect(estadoDaReferencia({ referencia: ref, monotonicoMs: 5, bootId: "outro" }).estado).toBe("invalida_apos_reinicio");
  });
});

describe("payload da sincronização", () => {
  it("versão do app, marca, modelo, Android e GPS válido; nada pessoal", () => {
    const agoraMs = Date.parse("2026-10-01T12:00:00Z");
    expect(montarCorpoSincronizacao({
      app: { versao: "1.0.0", build: "7", commit: "abcdef1234567" }, aparelho: { marca: "motorola", modelo: "moto g54", android: "14", serial: "NAO-VAI" },
      gps: { lat: -8.1, lng: -34.9, precisao: 8, em: agoraMs - 5000 }, modeloFacial: "facenet-512-mit-v1", agoraMs,
    })).toEqual({
      appVersao: "1.0.0 (7)",
      aparelho: { marca: "motorola", modelo: "moto g54", android: "14", build: "7", commit: "abcdef123456" },
      modeloFacial: "facenet-512-mit-v1",
      gps: { lat: -8.1, lng: -34.9, precisao: 8 },
    });
  });

  it("sem informação nenhuma ainda sai um corpo válido", () => {
    expect(montarCorpoSincronizacao()).toEqual({ appVersao: "", aparelho: { marca: "", modelo: "", android: "", build: "", commit: "" } });
    // Fila: só contagens saneadas; sem fila informada o campo nem vai.
    expect(montarCorpoSincronizacao({ fila: { pendentes: 3, fotos: "2", fotosComProblema: -1, arquivadasSemEnvio: 1.9, nome: "x" } }).fila)
      .toEqual({ pendentes: 3, fotos: 2, fotosComProblema: 0, arquivadasSemEnvio: 1 });
  });
});

describe("calibração facial", () => {
  it("parâmetros centralizados refletem o motor FaceNet-512 atual", () => {
    expect(PARAMETROS_FACIAIS).toMatchObject({
      scoreMinimoDeteccao: 0.5, limiarReconhecimento: 0.65, margemSobreSegundo: 0.08, giroMaximoDeFrente: 0.15,
      giroMinimoVirado: 0.2, similaridadeMinimaVirado: 0.35, segundoRostoScoreMaximo: 0.75, larguraMinimaRosto: 0.22,
      inclinacaoMaximaGraus: 15, capturasCadastro: 3,
    });
    expect([LIMIAR_RECONHECIMENTO, MARGEM_SOBRE_SEGUNDO, BLAZEFACE.scoreMinimo]).toEqual([0.65, 0.08, 0.5]);
    expect(Object.isFrozen(PARAMETROS_FACIAIS)).toBe(true);
  });

  it("amostra guarda só números e ids - vetor e foto são descartados", () => {
    const resultado = { reconhecido: true, employeeId: "e1", melhor: { employeeId: "e1", similaridade: 0.81, vetor: [1, 2] }, segundo: { employeeId: "e2", similaridade: 0.4 } };
    const a = amostraDeCalibracao({ esperado: "e1", resultado, deteccao: { score: 0.97, larguraRosto: 0.4, giro: 0.02, foto: "base64..." } });
    expect(a).toEqual({ esperado: "e1", aceito: "e1", top1Id: "e1", top1: 0.81, top2: 0.4, scoreDeteccao: 0.97, larguraRosto: 0.4, giro: 0.02 });
  });

  it("mede falso aceite, falsa rejeição e as distribuições", () => {
    const cad = [{ employeeId: "e1", vetor: [1, 0, 0] }, { employeeId: "e2", vetor: [0, 1, 0] }];
    const tentar = (esperado, vetor) => amostraDeCalibracao({ esperado, resultado: identificar(vetor, cad), deteccao: { score: 0.9 } });
    const amostras = [
      tentar("e1", [1, 0.1, 0]),        // genuína aceita
      tentar("e1", [0.5, 0.5, 0.7]),    // genuína rejeitada (falsa rejeição)
      tentar(null, [0.9, 0.05, 0.1]),   // impostor aceito como e1 (falso aceite)
      tentar(null, [0, 0, 1]),          // impostor rejeitado
    ];
    const r = relatorioCalibracao(amostras);
    expect(r.noCampo).toMatchObject({ tentativas: 4, genuinas: 2, impostoras: 2, falsoAceite: 1, falsaRejeicao: 1, acertos: 1, taxaFalsoAceite: 0.25, taxaFalsaRejeicao: 0.5 });
    expect(r.distribuicao.genuinas.top1.n).toBe(2);
    expect(r.parametros).toEqual({ limiarReconhecimento: 0.65, margemSobreSegundo: 0.08 });
    const curva = varrerLimiares(amostras, [{ limiar: 0.65, margem: 0.08 }, { limiar: 0.999, margem: 0.08 }]);
    expect(curva[0]).toMatchObject({ falsoAceite: 1 });
    expect(curva[1]).toMatchObject({ falsoAceite: 0, falsaRejeicao: 2 });
  });
});
