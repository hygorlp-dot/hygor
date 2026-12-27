import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
import DocumentCenter from './DocumentCenter.jsx';
import {queryStorageKey} from '../../domains/financeiro/saved-queries.js';

it('busca cliente sem acentos e parcela na central, mantendo a identificação no memorial',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 const data={obras:[{id:'o',name:'Obra de teste',cliente:'Cliente José'}],medicoes:[{id:'m',obraId:'o',descricao:'Medição',competencia:'2026-10',dataEmissao:'2026-10-01',numeroParcela:'PAR-42',valorPrevisto:100}]};
 let detail;const props={data,obraId:'o',competence:'2026-10',onViewChange:()=>{},onOpen:value=>{detail=value;}};
 try{
  for(const query of ['cliente jose','par-42']){
   act(()=>root.render(<DocumentCenter {...props} view={{query,filter:'all',selected:'medicao:m'}}/>));
   expect(el.querySelectorAll('article')).toHaveLength(1);expect(el.querySelector('aside').textContent).toContain('Cliente José');
  }
  act(()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Ver memorial').click());
  expect(detail.items[0]).toMatchObject({counterparty:'Cliente José',documentNumber:'PAR-42'});
 }finally{act(()=>root.unmount());el.remove();}
});
it('preserva a página no retorno, pesquisa no conjunto completo e explica seleção indisponível',()=>{
 const el=document.createElement('div');document.body.append(el);let root=createRoot(el),view={query:'',filter:'all',selected:null};
 const data={obras:[{id:'a',name:'Obra Alfa'}],notasFiscais:Array.from({length:61},(_,i)=>({id:`n${i}`,numero:`V${i}`,obraId:'a',emissao:'2026-10-01',status:'recebida',valorBruto:i+1}))};
 const render=()=>act(()=>root.render(<DocumentCenter data={data} obraId="a" competence="2026-10" view={view} onViewChange={next=>{view=typeof next==='function'?next(view):next;}} onOpen={()=>{}}/>));
 try{
  render();expect(el.querySelectorAll('article')).toHaveLength(25);act(()=>[...el.querySelectorAll('button')].find(button=>button.textContent==='Próxima página').click());render();expect(el.textContent).toContain('Página 2 de 3');
  act(()=>root.unmount());root=createRoot(el);render();expect(el.textContent).toContain('Página 2 de 3');
  view={...view,query:'V60'};render();expect(el.querySelectorAll('article')).toHaveLength(1);expect(el.querySelector('article').textContent).toContain('V60');
  view={...view,selected:'nota_fiscal:removed'};render();expect(el.textContent).toContain('O registro selecionado não está disponível neste recorte');
 }finally{act(()=>root.unmount());el.remove();}
});

it('a conferência distingue link indisponível de arquivo protegido com o mesmo critério do registro',async()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 const note={id:'n',obraId:'a',numero:'123',status:'recebida',emissao:'2026-10-01',valorBruto:100,documentos:[{url:'javascript:alert(1)'}]};
 const props={obraId:'a',competence:'2026-10',view:{query:'',filter:'all',selected:'nota_fiscal:n'},onViewChange:()=>{},onReview:()=>{},onOpen:()=>{}};
 try{
  act(()=>root.render(<DocumentCenter {...props} data={{notasFiscais:[note]}}/>));
  expect(el.querySelector('aside').textContent).toContain('Endereço indisponível');expect(el.querySelector('aside a')).toBeNull();
  const url='/api/microsoft/onedrive?action=file&driveId=a&itemId=b&sig=c';
  await act(async()=>root.render(<DocumentCenter {...props} resolveFile={async()=>({ok:true,url:'https://example.test/original'})} data={{notasFiscais:[{...note,documentos:[{url,nome:'Original'}]}]}}/>));
  expect(el.querySelector('aside a').getAttribute('href')).toBe('https://example.test/original');expect(el.querySelector('aside').textContent).toContain('Referência cadastrada');
 }finally{act(()=>root.unmount());el.remove();}
});

const consultaSalva=({user={id:'u1',role:'admin'},obraSalva='b',obraAtual='a'}={})=>{
 const config={companyId:'local-teste'},key=queryStorageKey(user,config);
 localStorage.setItem(key,JSON.stringify([{id:'q1',name:'Notas da Obra B',value:{query:'V1',filter:'all',competence:'2026-10',obraId:obraSalva}}]));
 const data={config,obras:[{id:'a',name:'Obra Alfa'},{id:'b',name:'Obra Beta'}],notasFiscais:[{id:'n1',numero:'V1',obraId:'a',emissao:'2026-10-01',status:'recebida',valorBruto:1}]};
 const onObra=vi.fn(),onUseWork=vi.fn(),onCompetence=vi.fn(),state={view:{query:'',filter:'all',selected:null}};
 const el=document.createElement('div');document.body.append(el);const r=createRoot(el);
 const render=obraId=>act(()=>r.render(<DocumentCenter data={data} obraId={obraId} competence="2026-10" currentUser={user} onObra={onObra} onUseWork={onUseWork} onCompetence={onCompetence} view={state.view} onViewChange={next=>{state.view=typeof next==='function'?next(state.view):next;}} onOpen={()=>{}}/>));
 render(obraAtual);
 const sel=el.querySelector('select[aria-label="Consulta salva"]');
 act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(sel,'q1');sel.dispatchEvent(new Event('change',{bubbles:true}));});
 act(()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Aplicar consulta').click());
 const box=el.querySelector('.saved-document-queries'),usar=()=>[...box.querySelectorAll('button')].find(b=>b.textContent.startsWith('Usar '));
 return {box,usar,sel,render,onObra,onUseWork,onCompetence,state,end:()=>{act(()=>r.unmount());el.remove();localStorage.removeItem(key);}};
};

it('consulta salva com outra obra: busca, situação e mês voltam, a obra não muda sozinha e a tela oferece usá-la no topo',()=>{
 const t=consultaSalva();
 expect(t.onObra).not.toHaveBeenCalled();expect(t.onCompetence).toHaveBeenCalledWith('2026-10');expect(t.state.view.query).toBe('V1');
 expect(t.box.textContent).toContain('A obra salva (Obra Beta) não foi aplicada; a tela segue a Obra em foco (Obra Alfa).');
 expect(t.box.textContent).toContain('Salva busca, situação, obra e mês');expect(t.box.textContent).toContain('a obra salva não muda a Obra em foco');
 expect(t.onUseWork).not.toHaveBeenCalled();
 act(()=>t.usar().click());
 expect(t.onUseWork).toHaveBeenCalledWith('b');expect(t.usar()).toBeUndefined();
 expect(t.box.textContent).toContain('Obra da consulta aplicada no topo.');
 expect(t.box.textContent).not.toContain('não foi aplicada');
 // O foco volta ao seletor da consulta: o botão sumiu.
 expect(document.activeElement).toBe(t.sel);
 t.end();
});

it('consulta salva com obra fora do acesso do usuário vinculado não oferece trocar a obra',()=>{
 const t=consultaSalva({user:{id:'u2',role:'engenheiro',obraId:'a'}});
 expect(t.usar()).toBeUndefined();
 expect(t.box.textContent).not.toContain('não foi aplicada');
 expect(t.onUseWork).not.toHaveBeenCalled();expect(t.onObra).not.toHaveBeenCalled();
 t.end();
});

it('consulta salva em Todas as obras ou na mesma obra aplica sem aviso de obra',()=>{
 for(const obraSalva of ['all','a']){
  const t=consultaSalva({obraSalva});
  expect(t.box.textContent).toContain('Consulta aplicada. Nenhum registro foi alterado.');
  expect(t.usar()).toBeUndefined();
  t.end();
 }
});

it('usuário vinculado: o aviso diz "Todo o seu acesso" e não oferece trocar a obra no topo',()=>{
 const t=consultaSalva({user:{id:'u3',role:'engenheiro',obraId:'a'},obraSalva:'a',obraAtual:'all'});
 expect(t.box.textContent).toContain('A obra salva (Obra Alfa) não foi aplicada; a tela segue a Obra em foco (Todo o seu acesso).');
 expect(t.usar()).toBeUndefined();
 expect(t.onUseWork).not.toHaveBeenCalled();
 t.end();
});

it('o aviso da obra salva sai quando a Obra em foco muda',()=>{
 const t=consultaSalva();
 expect(t.box.textContent).toContain('não foi aplicada');
 t.render('b');
 expect(t.box.textContent).not.toContain('não foi aplicada');
 expect(t.usar()).toBeUndefined();
 t.end();
});
