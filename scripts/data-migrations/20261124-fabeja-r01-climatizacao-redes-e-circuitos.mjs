import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const project = {
  "rooms": [
    {
      "floor": "Térreo",
      "name": "Administração",
      "area": 7.4,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.36,
      "drain": 2.36,
      "collector": 5,
      "air": 69.98,
      "circ": "P13/P14/P18 (setor, distribuir por sala)",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Administração",
      "area": 7.83,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.4,
      "drain": 2.4,
      "collector": 5,
      "air": 70.91,
      "circ": "P13/P14/P18 (setor, distribuir por sala)",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Antessala",
      "area": 30.26,
      "units": 1,
      "capacity": 24000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 6.75,
      "drain": 3.75,
      "collector": 5,
      "air": 281.36,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Atendimento",
      "area": 14.9,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.93,
      "drain": 2.93,
      "collector": 5,
      "air": 122.18,
      "circ": "P7 (mesmo setor, ponto a validar)",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Auditório",
      "area": 223.53,
      "units": 5,
      "capacity": 48000,
      "liquid": "3/8",
      "gas": "3/4",
      "copper": 57.38,
      "drain": 42.38,
      "collector": 5,
      "air": 3365.37,
      "circ": "A3/A5/A6/A10",
      "reuse": 4
    },
    {
      "floor": "Térreo",
      "name": "Caixa",
      "area": 5.28,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.15,
      "drain": 2.15,
      "collector": 5,
      "air": 47.4,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Coordenação",
      "area": 13.34,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.83,
      "drain": 2.83,
      "collector": 5,
      "air": 100.81,
      "circ": "P21",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Diploma",
      "area": 8.41,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.45,
      "drain": 2.45,
      "collector": 5,
      "air": 54.17,
      "circ": "P17",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Escritório",
      "area": 7.4,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.36,
      "drain": 2.36,
      "collector": 5,
      "air": 51.98,
      "circ": "P16",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Espera",
      "area": 14.9,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.93,
      "drain": 2.93,
      "collector": 5,
      "air": 158.18,
      "circ": "P7 (setor Atendimento/Espera)",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Financeiro",
      "area": 7.78,
      "units": 1,
      "capacity": 9000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.39,
      "drain": 2.39,
      "collector": 5,
      "air": 52.8,
      "circ": "P12",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Presidência / Reunião",
      "area": 15.71,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.98,
      "drain": 2.98,
      "collector": 5,
      "air": 141.93,
      "circ": "P15",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Projeção",
      "area": 10.2,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.6,
      "drain": 2.6,
      "collector": 5,
      "air": 58.03,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Refeitório",
      "area": 11.02,
      "units": 1,
      "capacity": 12000,
      "liquid": "1/4",
      "gas": "3/8",
      "copper": 5.66,
      "drain": 2.66,
      "collector": 5,
      "air": 131.8,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "Térreo",
      "name": "Sala 01",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "S8/S15",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 02",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "T7/T20",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 03",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "T17/T19",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 04",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "S14/S17",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 05",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "T8/T15",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 06",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "S12/S19",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 07",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "T3/T16",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 08",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "S6/S16",
      "reuse": 2
    },
    {
      "floor": "Térreo",
      "name": "Sala 09",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 15,
      "drain": 9,
      "collector": 5,
      "air": 1040.76,
      "circ": "T6/T18",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Auditório",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 17.37,
      "drain": 10.37,
      "collector": 8.15,
      "air": 995.4,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Laboratório",
      "area": 46.9,
      "units": 1,
      "capacity": 60000,
      "liquid": "3/8",
      "gas": "3/4",
      "copper": 7.92,
      "drain": 4.42,
      "collector": 8.15,
      "air": 702.07,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Laboratório",
      "area": 49,
      "units": 1,
      "capacity": 60000,
      "liquid": "3/8",
      "gas": "3/4",
      "copper": 8,
      "drain": 4.5,
      "collector": 8.15,
      "air": 708.12,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 10",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 11",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 12",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "",
      "reuse": 0
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 13",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B6/B19",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 14",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B16/B17",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 15",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B18/B20",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 16",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B13/B15",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 17",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B3/B7",
      "reuse": 2
    },
    {
      "floor": "1º pavimento",
      "name": "Sala 18",
      "area": 70,
      "units": 2,
      "capacity": 36000,
      "liquid": "3/8",
      "gas": "5/8",
      "copper": 16,
      "drain": 9,
      "collector": 8.15,
      "air": 1040.76,
      "circ": "B12/B14",
      "reuse": 2
    }
  ],
  "totals": {
    "units": 58,
    "copper": 443.46,
    "drain": 258.46,
    "collector": 212.8,
    "air": 25846.17,
    "reuse": 34
  },
  "copperByDiameter": {
    "1/4": 67.04,
    "3/8": 443.46000000000004,
    "5/8": 303.12,
    "3/4": 73.3
  },
  "circuits": [
    {
      "code": "P7",
      "label": "Ar Cond. 19",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "P12",
      "label": "Ar Cond. 20",
      "section": "2,5",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P13",
      "label": "Ar Cond. 25",
      "section": "4",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P14",
      "label": "Ar Cond. 26",
      "section": "4",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P15",
      "label": "Ar Cond. 21",
      "section": "4",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P16",
      "label": "Ar Cond. 22",
      "section": "2,5",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P17",
      "label": "Ar Cond. 23",
      "section": "2,5",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P18",
      "label": "Ar Cond. 27",
      "section": "4",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "P21",
      "label": "Ar Cond. 24",
      "section": "2,5",
      "protection": 25,
      "va": 3080
    },
    {
      "code": "B3",
      "label": "Ar Con. (sala 10) (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B6",
      "label": "Ar Con. 03 (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B7",
      "label": "Ar Con. (sala 10) (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B12",
      "label": "Ar Con. 21 (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B13",
      "label": "Ar Con. 20 (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B14",
      "label": "Ar Con. 21 (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B15",
      "label": "Ar Con. 20 (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B16",
      "label": "Ar Con. 19 (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B17",
      "label": "Ar Con. 19 (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B18",
      "label": "Ar Con. 14 (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B19",
      "label": "Ar Con. 03 (2)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "B20",
      "label": "Ar Con. 14 (1)",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T3",
      "label": "Ar Cond. 08",
      "section": "6",
      "protection": 40,
      "va": 4000
    },
    {
      "code": "T6",
      "label": "Ar Cond. 09",
      "section": "6",
      "protection": 40,
      "va": 4000
    },
    {
      "code": "T7",
      "label": "Ar Cond. 05",
      "section": "4",
      "protection": 20,
      "va": 4000
    },
    {
      "code": "T8",
      "label": "Ar Cond. 07",
      "section": "6",
      "protection": 40,
      "va": 4000
    },
    {
      "code": "T15",
      "label": "Ar Condicionado",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T16",
      "label": "Ar Condicionado",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T17",
      "label": "Ar Condicionado",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T18",
      "label": "Ar Condicionado",
      "section": "6",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T19",
      "label": "Ar Cond. 14",
      "section": "6",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "T20",
      "label": "Ar Cond. 14",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S6",
      "label": "Ar Cond. 10",
      "section": "6",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S8",
      "label": "Ar Cond. 04",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S12",
      "label": "Ar Condicionado",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S14",
      "label": "Ar Condicionado",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S15",
      "label": "Ar Cond. 13",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S16",
      "label": "Ar Condicionado",
      "section": "6",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S17",
      "label": "Ar Cond. 12",
      "section": "4",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "S19",
      "label": "Ar Cond. 11",
      "section": "6",
      "protection": 32,
      "va": 4000
    },
    {
      "code": "A3",
      "label": "Ar Con. Audi. 4",
      "section": "6",
      "protection": 50,
      "va": 6500
    },
    {
      "code": "A5",
      "label": "Ar Con. Audi. 3",
      "section": "6",
      "protection": 50,
      "va": 6500
    },
    {
      "code": "A6",
      "label": "Ar Con. Audi. 6",
      "section": "6",
      "protection": 50,
      "va": 6500
    },
    {
      "code": "A10",
      "label": "Ar Con. Aud. 1",
      "section": "6",
      "protection": 50,
      "va": 6500
    }
  ]
};
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const stageId = 'fabeja-r01-climatizacao';
const budgetId = 'dieurms4og6f';
const syncKey = 'compatibilizacaoClimatizacao20261124';
const originalKey = 'provisaoClimatizacaoPorAmbiente20261124';
const noteId = 'fabeja-r01-nota-climatizacao';
const [mode, backupPath] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
if (mode === '--apply') assert.ok(backupPath);

const electrical = 'Elétrico CFP2027, EL01 a EL06, EL09 e EL11. Revisão das abreviações Ar Cond. e Ar Con. confirmou 43 circuitos, 18 T/S das salas térreas, 12 B do pavimento superior, 9 P do setor de apoio térreo e 4 A do auditório. Soma de cargas 174.640 VA, sem fator de demanda. Dos 58 conjuntos previstos, a diferença global de 15 é o mínimo a acrescentar sob a premissa de um circuito por conjunto e aproveitamento integral. A memória já identifica 34 correspondências espaciais. Nove circuitos do apoio exigem atribuição final. Validar tensão, corrente, polos, proteção, cabos, capacidade e balanceamento dos quadros antes do lançamento de materiais.';
const pipes = 'Estudo por ambiente vinculado ao orçamento. Cenário geométrico: 443,46 m de percurso de pares frigorígenos, ou 886,92 m somados os dois tubos por percurso. Drenos: 258,46 m de ramais e 212,80 m de coletores no cenário, total 471,26 m. Medidas assumem condensadoras junto à fachada, sem traçado validado, e não são quantidades de execução. Confirmar posição, comprimentos equivalentes, bitolas, prumadas, cotas e descarga antes de lançar metros.';
const air = 'Vazão preliminar de 25.846 m³/h de ar exterior para 35 ambientes, com cerca de 1.041 m³/h por sala de aula. Vazões por zona registradas na memória. Confirmar lotações e projeto de ventilação com captação, filtragem, distribuição, pressões e eventual recuperação de energia para definir equipamentos, dutos e terminais.';
const tender = 'A memória inclui estimativas de estudo sem preço. As rotas e o arranjo executivo da elétrica, do cobre, dos drenos e da renovação serão objeto de lançamento após validação.';
const copperIds = new Set(['8r435qrpog6g','6dgrqsydog6g','ofe20g68og6g','v2m5ex5cog6g','i9e9bj7oog6g']);
const newIds = ['fabeja-r01-ac-memoria-redes', 'fabeja-r01-ac-memoria-ar-exterior'];
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl:'require', max:1, connect_timeout:10 });

async function read(sql, lock) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

function audit(budget) {
  const calc = calculateBudget(budget);
  return { total:calc.total, bdi:budget.bdi, zeros:calc.items.filter(x=>x.quantidade===0).length,
    units:calc.items.filter(x=>x.id.startsWith('fabeja-r01-ac-')).reduce((n,x)=>n+x.quantidade,0), circuits:project.circuits.length,
    preliminary:project.totals };
}

async function run(sql) {
  const row = await read(sql, mode === '--apply');
  const data = decodeAppData(row.value);
  const budget = data.orcamentos.find(x=>x.id===budgetId);
  assert.equal(budget?.obraId,'da3v6mk9nhy5');
  assert.equal(budget.status,'rascunho');
  assert.ok(!budgetIsImmutable(budget) && budget.memoriaCalculo?.[originalKey]);
  assertBudgetHierarchy(budget);
  assert.equal(project.rooms.length, 35);
  assert.equal(project.rooms.reduce((sum, room)=>sum+room.units,0), 58);
  assert.equal(project.circuits.length, 43);
  assert.equal(new Set(project.circuits.map(x=>x.code)).size, 43);
  assert.equal(project.circuits.reduce((sum,x)=>sum+x.va,0),174640);
  const oldRows = budget.itens.filter(item=>item.id===noteId || copperIds.has(item.id));
  assert.equal(oldRows.length,6);
  assert.ok(oldRows.every(item=>item.etapaId===stageId && item.quantidade===0));
  const byId = new Map(budget.itens.map(i=>[i.id,i]));
  const newNotes = [pipes, air].map((note,i)=>({
    id:newIds[i],etapaId:stageId,tipo:'titulo',fonte:'',codigo:'',unidade:'',quantidade:0,precoUnit:0,precoRef:0,bdi:'',
    codigoNaoEncontrado:false,descricao:i===0?'Climatização — memória preliminar de cobre e drenos':'Climatização — vazões preliminares de renovação',
    composicao:note,
  }));
  const updatedText = `${electrical} ${tender}`;
  const current = budget.memoriaCalculo[syncKey];
  if (current) {
    assert.deepEqual(current.project,project);
    for (const note of newNotes) assert.deepEqual(byId.get(note.id),note);
    assert.equal(byId.get(noteId).composicao,updatedText);
    assert.ok(oldRows.filter(x=>copperIds.has(x.id)).every(x=>x.composicao.includes('43 circuitos')));
    return {mode,...audit(budget)};
  }
  assert.notEqual(mode,'--verify');
  assert.ok(!newIds.some(id=>byId.has(id)));
  const updated = { ...budget, updatedAt:new Date().toISOString(), itens:[
    ...budget.itens.map(item=>{
      if(item.id===noteId) return {...item,descricao:'Climatização — compatibilização de circuitos e redes',composicao:updatedText};
      if(copperIds.has(item.id)) return {...item,composicao:'Elétrico CFP2027 revisado indica 43 circuitos de climatização. Medir comprimentos e bitolas no projeto mecânico. 103290 e 97328 cobrem 3/8″ em condições distintas de instalação. Ver memória preliminar dos pares e drenos.'};
      return item;
    }),
    ...newNotes,
  ], memoriaCalculo:{...budget.memoriaCalculo,[syncKey]:{date:'2026-11-24',source:'EL01–06/09/11 e áreas DWG. Cenário de redes sem quantidade executiva.',project,originalRows:oldRows}}};
  assertBudgetHierarchy(updated);
  assert.deepEqual(audit(updated),audit(budget));
  if(mode==='--apply'){
    await writeFile(backupPath,JSON.stringify({company,key,before:budget,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const next={...data,orcamentos:data.orcamentos.map(item=>item.id===budgetId?updated:item)};
    const written=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length,1);
    assert.deepEqual(decodeAppData((await read(sql,false)).value),next);
  }
  return {mode,...audit(updated)};
}
try{
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}

