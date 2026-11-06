// @vitest-environment node
import { it, expect, vi } from "vitest";
import { atorFiscal, empregadosFiscais, sincronizarCadastroFiscal } from "./cadastro.js";
it('identificacao de responsavel nunca inventa CPF',()=>{
 expect(atorFiscal({id:'rh',cpf:'529.982.247-25'})).toEqual({id:'rh',cpf:'52998224725'});
 expect(atorFiscal({id:'rh',cpf:'00000000000'}).cpf).toBeNull();
});
it('projecao exclui telefone, salario, documentos e biometria sem mutar o cadastro',()=>{
 const e={id:'e1',name:'TESTE',cpf:'52998224725',obra:'a',phone:'81999999999',salary:1000,biometrics:{secret:1}};
 const before=JSON.stringify(e);
 expect(empregadosFiscais({employees:[e]})).toEqual([{id:'e1',name:'TESTE',cpf:'52998224725',obra:'a',active:true}]);
 expect(JSON.stringify(e)).toBe(before);expect(empregadosFiscais({})).toBeNull();
});
it('dominio sem cadastro nao dispara sincronizacao; lista vazia e uma exclusao explicita',async()=>{
 const tx=vi.fn().mockResolvedValue({});tx.json=v=>v;
 await sincronizarCadastroFiscal(tx,'empresa',{id:'rh'},{});expect(tx).not.toHaveBeenCalled();
 await sincronizarCadastroFiscal(tx,'empresa',{id:'rh'},{employees:[]});expect(tx).toHaveBeenCalledTimes(1);
 expect(tx.mock.calls[0].at(-1)).toEqual([]);
});
