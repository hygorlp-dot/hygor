import { describe, expect, it } from "vitest";
import { arcdApprovalEngine } from "./arcd-engine.js";

const data = {
  usuarios: [
    { id: "u1", nome: "Ana", role: "compras" },
    { id: "u2", nome: "Bruno", role: "financeiro" },
    { id: "u3", nome: "Carla", role: "admin" },
    { id: "u4", nome: "Davi", role: "engenheiro" },
    { id: "u5", nome: "Edu", role: "compras", active: false },
  ],
  obras: [{ id: "o1", engineerId: "u4" }, { id: "o2", engineerId: "u5" }, { id: "o3" }],
};
const resolver = (tipoAprovador, contexto = {}, referenciasAprovadores) =>
  arcdApprovalEngine.resolverAprovadoresEtapa({ tipoAprovador, referenciasAprovadores }, contexto, data).map(u => u.id);

describe("aprovadores da ARCD", () => {
  it("resolve usuário, cargo, perfil e grupo só entre usuários ativos, sem repetir", () => {
    expect(resolver("usuario", {}, ["u1", "u5", "zz"])).toEqual(["u1"]);
    expect(resolver("cargo", {}, ["compras", "compras"])).toEqual(["u1"]);
    expect(resolver("perfil", {}, ["financeiro"])).toEqual(["u2"]);
    expect(resolver("grupo", {}, ["admin"])).toEqual(["u3"]);
  });

  it("usa o engenheiro da obra como responsável e gerente, quando ativo", () => {
    expect(resolver("responsavelObra", { obraId: "o1" })).toEqual(["u4"]);
    expect(resolver("gerenteObra", { obraId: "o1" })).toEqual(["u4"]);
    expect(resolver("responsavelObra", { obraId: "o2" })).toEqual([]);
    expect(resolver("responsavelObra", { obraId: "o3" })).toEqual([]);
  });

  it("resolve papéis fixos e o aprovador escolhido na solicitação", () => {
    expect(resolver("compradorResponsavel")).toEqual(["u1"]);
    expect(resolver("financeiro")).toEqual(["u2"]);
    expect(resolver("administrador")).toEqual(["u3"]);
    expect(arcdApprovalEngine.resolverAprovadoresEtapa({ tipoAprovador: "campoSolicitacao" }, { aprovadorEspecificoId: "x9" }, data))
      .toEqual([{ id: "x9", nome: "x9" }]);
    expect(resolver("campoSolicitacao")).toEqual([]);
  });

  it("devolve vazio para papéis ainda sem cadastro na ARCD", () => {
    for (const tipo of ["responsavelCentroCusto", "responsavelDepartamento", "superiorHierarquico", "controladoria", "diretoria", "inexistente"]) {
      expect(resolver(tipo)).toEqual([]);
    }
  });
});
