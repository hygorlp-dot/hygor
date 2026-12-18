import { expect, it } from "vitest";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../sync/operational-commands.js";
import { reviewableFieldReportSuggestion } from "./field-report-suggestion.js";

const diary={id:"rdo",obraId:"obra",data:"2026-12-01",status:"preparacao",version:1,descricao:"A placa caiu no acesso.",
  fotos:[{legenda:"Portão sul sem placa."}],ocorrencias:"Texto manual",pendencias:"Conferir a trena",revisaoEngenheiro:{aprovado:true}};
const suggestion={descricao:"Conferir a posição da placa",evidencia:{origem:"relato",trecho:"A placa caiu"}};
const command={type:OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,idempotencyKey:"pendencia-sintetica-1",expectedVersion:1,
  payload:{report:{id:diary.id,obraId:diary.obraId,ocorrencias:"Não alterar"},pendingSuggestion:suggestion}};

it("confere a evidência literal na origem declarada",()=>{
  expect(reviewableFieldReportSuggestion(diary,suggestion)).toEqual(suggestion);
  expect(reviewableFieldReportSuggestion(diary,{...suggestion,evidencia:{origem:"legenda",indiceFoto:0,trecho:"Portão sul"}})).not.toBeNull();
  expect(reviewableFieldReportSuggestion(diary,{...suggestion,evidencia:{origem:"legenda",indiceFoto:1,trecho:"Portão sul"}})).toBeNull();
  expect(reviewableFieldReportSuggestion(diary,{...suggestion,evidencia:{origem:"relato",trecho:"Falha inventada"}})).toBeNull();
  expect(reviewableFieldReportSuggestion(diary,{...suggestion,descricao:"linha 1\nlinha 2"})).toBeNull();
});

it("aplica uma pendência ao rascunho, sem copiar campos extras, e reconhece a repetição",()=>{
  const result=applyOperationalCommand({rdos:[diary]},command);
  expect(result.ok).toBe(true);
  expect(result.data.rdos[0]).toMatchObject({...diary,version:2,pendencias:"Conferir a trena\n• Conferir a posição da placa"});
  expect(applyOperationalCommand(result.data,command)).toMatchObject({ok:true,idempotent:true});
  expect(applyOperationalCommand(result.data,{...command,idempotencyKey:"pendencia-sintetica-2",expectedVersion:2}).ok).toBe(false);
});

it("recusa versão antiga, diário concluído e troca de obra",()=>{
  expect(applyOperationalCommand({rdos:[diary]},{...command,expectedVersion:undefined}).ok).toBe(false);
  expect(applyOperationalCommand({rdos:[diary]},{...command,expectedVersion:0}).ok).toBe(false);
  expect(applyOperationalCommand({rdos:[{...diary,status:"concluido"}]},command).ok).toBe(false);
  expect(applyOperationalCommand({rdos:[diary]},{...command,payload:{...command.payload,report:{...command.payload.report,obraId:"outra"}}}).ok).toBe(false);
});

it("aceita a versão zero de um rascunho legado já gravado",()=>{
  const legacy={...diary,version:undefined,status:undefined};
  expect(applyOperationalCommand({rdos:[legacy]},{...command,expectedVersion:0}).data.rdos[0]).toMatchObject({version:1});
});
