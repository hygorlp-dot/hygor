import { describe, expect, it } from "vitest";
import { separarSecoesSemPermissao } from "../src/domains/sync/section-roles.js";
import { authorizeSectionChanges } from "./section-authorizations.js";

// Caso real de 16/12/2026: a conta Engenharia (engenheiro) editou o orçamento
// e, na mesma edição, havia uma alteração em `obras`. O servidor recusava o
// envio inteiro e o orçamento era desfeito na tela.
const engenheiro = { id: "u-eng", role: "engenheiro", active: true, accessTabs: null };
const servidor = {
  obras: [{ id: "obra-1", name: "Q1-01", area: 324.67 }],
  orcamentos: [{ id: "orc-1", obraId: "obra-1", itens: [{ id: "i1", precoUnit: 500 }] }],
};
const edicao = {
  obras: [{ id: "obra-1", name: "Q1-01", area: 330 }],
  orcamentos: [{ id: "orc-1", obraId: "obra-1", itens: [{ id: "i1", precoUnit: 520 }] }],
};
const secoesAlteradas = (base, proximo) =>
  Object.fromEntries(Object.keys(proximo).filter(key => JSON.stringify(base[key]) !== JSON.stringify(proximo[key])).map(key => [key, proximo[key]]));

describe("seções que o perfil não pode gravar", () => {
  it("sem a separação, o servidor recusa o envio inteiro, com o orçamento junto", () => {
    const erro = authorizeSectionChanges(engenheiro, secoesAlteradas(servidor, edicao), { before: servidor, after: edicao });
    expect(erro).toBe("Seu perfil não possui permissão para alterar esta seção.");
  });

  it("separa obras, mantém o orçamento e o servidor aceita o envio", () => {
    const { dados, bloqueadas } = separarSecoesSemPermissao("engenheiro", servidor, edicao);
    expect(bloqueadas).toEqual(["obras"]);
    expect(dados.obras).toEqual(servidor.obras);
    expect(dados.orcamentos[0].itens[0].precoUnit).toBe(520);
    const erro = authorizeSectionChanges(engenheiro, secoesAlteradas(servidor, dados), { before: servidor, after: dados });
    expect(erro).toBe("");
  });

  it("administrador envia tudo", () => {
    const { dados, bloqueadas } = separarSecoesSemPermissao("admin", servidor, edicao);
    expect(bloqueadas).toEqual([]);
    expect(dados).toBe(edicao);
  });

  it("seção sem regra na tabela continua com o servidor decidindo", () => {
    const proximo = { ...servidor, secaoNova: [{ id: "x" }] };
    expect(separarSecoesSemPermissao("engenheiro", servidor, proximo).bloqueadas).toEqual([]);
  });

  it("sem versão do servidor ainda, não mexe na edição", () => {
    expect(separarSecoesSemPermissao("engenheiro", null, edicao)).toEqual({ dados: edicao, bloqueadas: [] });
  });
});
