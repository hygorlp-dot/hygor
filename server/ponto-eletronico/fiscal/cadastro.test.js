// @vitest-environment node
import { it, expect, vi } from "vitest";
import { atorFiscal, cadastroFiscalMudou, empregadosFiscais, sincronizarCadastroFiscal } from "./cadastro.js";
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
it('lotacao segue o campo que a transferencia grava (obra), e entrada nula nao derruba o salvamento',()=>{
 // Funcionario legado com obraId antigo, transferido: so `obra` muda.
 expect(empregadosFiscais({employees:[{id:'e1',name:'T',cpf:'1',obraId:'A',obra:'B'}]})[0].obra).toBe('B');
 expect(empregadosFiscais({employees:[{id:'e1',name:'T',cpf:'1',obraId:'A'}]})[0].obra).toBe('A');
 expect(empregadosFiscais({employees:[null,'x',{id:'e1',name:'T',cpf:'1',obra:'a'}]})).toEqual([{id:'e1',name:'T',cpf:'1',obra:'a',active:true}]);
});
it('so ha sincronizacao quando o cadastro fiscal mudou; campo nao fiscal nao conta',()=>{
 const base={employees:[{id:'e1',name:'T',cpf:'1',obra:'a',salary:1000}]};
 expect(cadastroFiscalMudou(base,{employees:[{id:'e1',name:'T',cpf:'1',obra:'a',salary:2000,phone:'x'}]})).toBe(false);
 expect(cadastroFiscalMudou(base,{employees:[{id:'e1',name:'T',cpf:'1',obra:'b'}]})).toBe(true);
 expect(cadastroFiscalMudou(base,{employees:[]})).toBe(true);
 expect(cadastroFiscalMudou(base,{obras:[]})).toBe(false);          // gravacao sem cadastro: nada a sincronizar
 expect(cadastroFiscalMudou(null,base)).toBe(true);               // sem o valor de antes: sincroniza
});
