// Cadastro sem vínculo registrado (29/12/2026). Os mesmos três cadastros e os
// mesmos valores esperados são usados na Folha (FolhaView.test.jsx), no motor
// (labor-cost-engine.test.js), no DRE do servidor (server/dre-labor-cost.test.js)
// e na Gestão do ponto (Ponto.test.jsx).
//
// 2ª quinzena de dezembro de 2026 (21/12 a 05/01/2027), com os feriados de
// 25/12 e de 01/01. Diaristas sem VT/VR e sem encargo: o bruto da Folha é o
// custo de mão de obra do DRE.
//
// - Caio: copiado de outra empresa, inativo, sem admissão e sem desligamento,
//   diária de R$ 100 e nenhum ponto. Não aparece e não custa nada: R$ 0.
// - Dora: desligada em 28/12 (segunda), diária de R$ 120. Trabalhou 21 a 24/12
//   e 28/12 (5 dias, R$ 600) e recebe o feriado de 25/12 (R$ 120): R$ 720.
//   O feriado de 01/01 é posterior à saída e não entra.
// - Ana: ativa, diária de R$ 100. Trabalhou os 10 dias úteis (R$ 1.000) e
//   recebe os dois feriados (R$ 200): R$ 1.200.
//
// Antes da correção, Caio somava R$ 200 de feriado (25/12 e 01/01) no custo,
// sem obra: a quinzena dava R$ 2.120 na empresa.
export const WITHOUT_LINK_PERIOD = Object.freeze({ year:2026, month:11, fortnight:"q2" });
export const WITHOUT_LINK_REASON = "Cadastro copiado da ARCD, sem vínculo na MRC";
export const withoutLinkExpected = Object.freeze({
  fortnight:1920, december:1620, january:300,
  byEmployee:Object.freeze({ copiado:0, saida:720, ativa:1200 }),
  // Depois de "Registrar admissão" de Caio em 04/01/2027, com ponto em 04 e 05/01.
  afterAdmission:Object.freeze({ copiado:200, fortnight:2120, january:500 }),
});

const P = { status:"P", obraId:"o1" };
const pontos = dates => Object.fromEntries(dates.map(date => [date, { ...P }]));
const DEZEMBRO = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-28"];

export const withoutLinkScenario = () => ({
  config:{},
  obras:[{ id:"o1", name:"Alameda" }],
  employees:[
    { id:"copiado", name:"Caio Copiado", role:"SERVENTE", workArea:"campo", active:false, status:"desligado",
      startDate:"", endDate:"", terminationReason:WITHOUT_LINK_REASON, obra:"", lastObra:"", dailyRate:100, pixKey:"pix-caio", version:1 },
    { id:"saida", name:"Dora Desligada", role:"PEDREIRO", workArea:"campo", active:false, status:"desligado",
      startDate:"2026-03-02", endDate:"2026-12-28", terminationReason:"Pedido de demissão", obra:"", lastObra:"o1", dailyRate:120, pixKey:"pix-dora", version:3 },
    { id:"ativa", name:"Ana Ativa", role:"PEDREIRO", workArea:"campo", active:true, status:"ativo",
      startDate:"2026-01-05", endDate:"", obra:"o1", dailyRate:100, pixKey:"pix-ana", version:1 },
  ],
  attendance:{
    saida:pontos(DEZEMBRO),
    ativa:pontos([...DEZEMBRO, "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-04", "2027-01-05"]),
  },
  advances:[], changeLog:[],
});

// Uma observação lançada no ponto do cadastro copiado (sem presença) faz a
// Folha montar a linha dele. Os valores esperados são os mesmos: observação
// não é trabalho e não cria vínculo.
export const withoutLinkNoteScenario = () => {
  const data = withoutLinkScenario();
  data.attendance.copiado = { "2026-12-22":{ note:"Cadastro da ARCD: não trabalha na MRC" } };
  return data;
};

// O mesmo cadastro depois de "Registrar admissão" (vira ativo, com admissão em
// 04/01/2027) e com ponto em 04 e 05/01: R$ 200. O feriado de 01/01 é anterior
// à admissão e continua fora.
export const withoutLinkAdmittedScenario = () => {
  const data = withoutLinkScenario();
  data.employees[0] = { ...data.employees[0], active:true, status:"ativo", startDate:"2027-01-04",
    terminationReason:"", obra:"o1", version:2 };
  data.attendance.copiado = pontos(["2027-01-04", "2027-01-05"]);
  return data;
};
