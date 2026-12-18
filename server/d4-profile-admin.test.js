import {describe,expect,it} from 'vitest';
import {D4_ACTION} from '../src/domains/administracao/d4-action-restrictions.js';
import {applyD4ProfileRestrictions,d4ProfileAccess} from './d4-profile-admin.js';

const admin={id:'admin',role:'admin'};
const member={id:'fin',nome:'Financeiro QA',role:'financeiro',obraId:'alfa',active:true,accessTabs:['medicoes','fin']};
const payload={usuarios:[admin,member,{id:'scoped',role:'admin',obraId:'alfa'}],medicoes:[{id:'m1',valorPrevisto:1000}],notasFiscais:[{id:'n1',valorBruto:1000}]};
const restrictions=[D4_ACTION.REVERSE_RECEIPT,D4_ACTION.APPROVE_INVOICE];
const profile=d4ProfileAccess(payload,admin.id,member.id).profile;
const command={targetUserId:member.id,expected:profile,restrictions,reason:' Revisão sintética. '};

describe('D4 — administração de restrições',()=>{
  it('altera só as ações e prepara auditoria com o motivo e as duas versões',()=>{
    const result=applyD4ProfileRestrictions(payload,admin.id,command);
    expect(result.kind).toBe('save');
    expect(result.data).toEqual({...payload,usuarios:[admin,{...member,d4ActionRestrictions:[...restrictions].sort()},payload.usuarios[2]]});
    expect(result.data.medicoes).toBe(payload.medicoes);
    expect(result.data.notasFiscais).toBe(payload.notasFiscais);
    expect(result.before).toEqual({userId:'fin',restrictions:[]});
    expect(result.after).toEqual({userId:'fin',restrictions:[...restrictions].sort(),reason:'Revisão sintética.'});
    expect(member).not.toHaveProperty('d4ActionRestrictions');
  });

  it.each(['fin','scoped','ausente'])('recusa o ator %s para ler e salvar',actor=>{
    expect(d4ProfileAccess(payload,actor,member.id).status).toBe(403);
    expect(applyD4ProfileRestrictions(payload,actor,command).status).toBe(403);
  });

  it('confere o cadastro do alvo apenas na base atual',()=>{
    expect(d4ProfileAccess({usuarios:[admin]},admin.id,member.id).status).toBe(404);
    expect(applyD4ProfileRestrictions({usuarios:[admin]},admin.id,command).status).toBe(404);
    expect(applyD4ProfileRestrictions({...payload,usuarios:[{...admin,active:false},member]},admin.id,command).status).toBe(403);
  });

  it.each([{reason:' '},{reason:'x'.repeat(501)},{restrictions:['conceder']},{restrictions:[restrictions[0],restrictions[0]]},{expected:null}])(
    'recusa configuração incompleta ou fora da lista conhecida',patch=>{
      expect(applyD4ProfileRestrictions(payload,admin.id,{...command,...patch}).status).toBe(400);
    });

  it.each([{role:'compras'},{obraId:'beta'},{active:false},{accessTabs:['fin']}])(
    'exige revisar a alteração quando o escopo gravado mudou',patch=>{
      const changed={...payload,usuarios:[admin,{...member,...patch}]};
      expect(applyD4ProfileRestrictions(changed,admin.id,command).status).toBe(409);
    });

  it('permite voltar à herança e trata a repetição da mesma intenção sem criar auditoria',()=>{
    const saved=applyD4ProfileRestrictions(payload,admin.id,command);
    expect(applyD4ProfileRestrictions(saved.data,admin.id,command).kind).toBe('unchanged');
    expect(applyD4ProfileRestrictions(saved.data,admin.id,{...command,restrictions:[]}).status).toBe(409);
    const restored=applyD4ProfileRestrictions(saved.data,admin.id,{...command,expected:saved.profile,restrictions:[]});
    expect(restored.kind).toBe('save');
    expect(restored.profile.restrictions).toEqual([]);
    expect(restored.before.restrictions).toEqual(saved.profile.restrictions);
  });
});
