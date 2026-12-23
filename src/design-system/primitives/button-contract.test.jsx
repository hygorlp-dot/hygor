import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it} from 'vitest';
import {Button as UiButton} from '../../components/ui/button.jsx';
import {Button as DesignButton} from './Button.jsx';
import {Btn,Inp,Sel,PageHero} from '../../LegacyApp.jsx';
import {PageHeader} from '../patterns/PageHeader.jsx';
it('as três APIs compartilham papéis e mantêm a intenção das variantes antigas',()=>{
 const el=document.createElement('div'),root=createRoot(el);
 try{act(()=>root.render(<><UiButton variant="outline">A</UiButton><DesignButton variant="secondary">B</DesignButton><Btn v="ghost">C</Btn><UiButton variant="destructive">D</UiButton><DesignButton variant="danger">E</DesignButton><Btn v="danger">F</Btn></>));expect([...el.querySelectorAll('button')].map(b=>b.dataset.mrcRole)).toEqual(['secondary','secondary','secondary','destructive','destructive','destructive']);expect([...el.querySelectorAll('button')].every(b=>b.classList.contains('mrc-button'))).toBe(true);}finally{act(()=>root.unmount());}
});
it('carregamento bloqueia reenvio, preserva rótulo acessível e não submete pelo adaptador',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);let calls=0,submits=0;
 try{act(()=>root.render(<form onSubmit={e=>{e.preventDefault();submits++;}}><Btn ariaLabel="Confirmar pagamento" loading="Salvando…" onClick={()=>calls++}>Confirmar</Btn><DesignButton onClick={()=>calls++}>Consultar</DesignButton><UiButton type="submit">Enviar</UiButton></form>));const buttons=el.querySelectorAll('button');expect(buttons[0].disabled).toBe(false);expect(buttons[0].getAttribute('aria-disabled')).toBe('true');expect(buttons[0].getAttribute('aria-busy')).toBe('true');expect(buttons[0].getAttribute('aria-label')).toBe('Confirmar pagamento');act(()=>{buttons[0].click();buttons[1].click();});expect(calls).toBe(1);expect(submits).toBe(0);act(()=>buttons[2].click());expect(submits).toBe(1);}finally{act(()=>root.unmount());el.remove();}
});
it('asChild desabilitado bloqueia também o handler do filho e mantém a referência',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);const ref=React.createRef();let calls=0;
 try{act(()=>root.render(<UiButton asChild disabled ref={ref}><a href="#record" onClick={()=>calls++}>Abrir registro</a></UiButton>));expect(ref.current.tagName).toBe('A');expect(ref.current.getAttribute('aria-disabled')).toBe('true');expect(ref.current.tabIndex).toBe(-1);act(()=>ref.current.click());expect(calls).toBe(0);}finally{act(()=>root.unmount());el.remove();}
});
it('cabeçalho legado pode ser seção sem repetir o título principal',()=>{
 const el=document.createElement('div'),root=createRoot(el);
 try{act(()=>root.render(<><PageHeader title="Financeiro"/><PageHero headingLevel={2} title="Notas fiscais"/><PageHeader headingLevel={3} title="Documentos pendentes"/></>));expect(el.querySelectorAll('h1')).toHaveLength(1);expect(el.querySelector('h2').textContent).toBe('Notas fiscais');expect(el.querySelector('h3').textContent).toBe('Documentos pendentes');}finally{act(()=>root.unmount());}
});
it('campos legados mantêm valor, referência, limites, opção bloqueada e erro associado',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el),ref=React.createRef();
 try{act(()=>root.render(<><Inp label="Valor pago" type="number" value="100" min="1" max="500" inputRef={ref} onChange={()=>{}} error="Confira o valor"/><Sel label="Origem" value="empresa" onChange={()=>{}} options={[{v:'empresa',l:'Empresa'},{v:'obra',l:'Caixa da obra',disabled:true}]}/></>));expect(ref.current.value).toBe('100');expect(ref.current.min).toBe('1');expect(ref.current.max).toBe('500');expect(ref.current.labels[0].textContent).toBe('Valor pago');const error=el.querySelector('[role=alert]');expect(ref.current.getAttribute('aria-describedby')).toContain(error.id);expect(el.querySelector('select').value).toBe('empresa');expect(el.querySelector('option[value=obra]').disabled).toBe(true);}finally{act(()=>root.unmount());el.remove();}
});

it('F4 · carregando mantém o foco no botão e não aceita nova ação nem envio do formulário',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);let clicks=0,submits=0;
 const render=loading=>act(()=>root.render(<form onSubmit={e=>{e.preventDefault();submits++;}}><UiButton type="submit" loading={loading} loadingLabel="Salvando…" onClick={()=>clicks++}>Salvar</UiButton></form>));
 try{
  render(false);const button=el.querySelector('button');button.focus();expect(document.activeElement).toBe(button);
  render(true);
  // jsdom não tira o foco de um botão que vira disabled; o que garante o foco no
  // navegador é o botão ocupado não receber disabled (prova em tests/visual/storybook-button-busy.mjs).
  expect(button.disabled).toBe(false);
  expect(document.activeElement).toBe(button);
  expect(button.textContent).toContain('Salvando…');
  act(()=>{button.click();button.click();});
  expect(clicks).toBe(0);expect(submits).toBe(0);
  render(false);act(()=>button.click());
  expect(clicks).toBe(1);expect(submits).toBe(1);
 }finally{act(()=>root.unmount());el.remove();}
});
it('F4 · ocupado e indisponível são estados distintos',()=>{
 const el=document.createElement('div');const root=createRoot(el);
 try{act(()=>root.render(<><UiButton loading>Salvar</UiButton><UiButton disabled>Salvar</UiButton></>));const [busy,off]=el.querySelectorAll('button');
  expect([busy.disabled,busy.getAttribute('aria-busy'),busy.getAttribute('aria-disabled')]).toEqual([false,'true','true']);
  expect([off.disabled,off.getAttribute('aria-busy')]).toEqual([true,null]);
 }finally{act(()=>root.unmount());}
});

it('F16 · indisponível com motivo continua focável, explica o motivo e não executa',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);let calls=0;
 try{
  act(()=>root.render(<><Btn disabled disabledReason="Conclua a conferência antes de aprovar." onClick={()=>calls++}>Aprovar</Btn><UiButton disabled onClick={()=>calls++}>Sem motivo</UiButton></>));
  const [withReason,plain]=el.querySelectorAll('button');
  expect(withReason.disabled).toBe(false);
  expect(withReason.getAttribute('aria-disabled')).toBe('true');
  act(()=>withReason.focus());expect(document.activeElement).toBe(withReason);
  const description=document.getElementById(withReason.getAttribute('aria-describedby'));
  expect(description.textContent).toBe('Conclua a conferência antes de aprovar.');
  expect(withReason.contains(description)).toBe(false); // fora do nome acessível
  expect(withReason.textContent).toBe('Aprovar');
  // O motivo é a dica (Tooltip), não mais um title duplicado.
  expect(description.getAttribute('role')).toBe('tooltip');
  expect(withReason.hasAttribute('title')).toBe(false);
  act(()=>withReason.click());expect(calls).toBe(0);
  expect(plain.disabled).toBe(true);expect(plain.hasAttribute('aria-describedby')).toBe(false);
 }finally{act(()=>root.unmount());el.remove();}
});

it('F3 · nomes canônicos e apelidos dão o mesmo papel; desconhecido avisa em desenvolvimento',async()=>{
 const {buttonRole,legacyButtonRole,BUTTON_VARIANTS}=await import('./button-contract.js');
 expect(BUTTON_VARIANTS).toEqual(['primary','secondary','quiet','destructive','destructive-solid','link']);
 expect(['outline','warning'].map(buttonRole)).toEqual(['secondary','secondary']);
 expect(['ghost','danger','success'].map(buttonRole)).toEqual(['quiet','destructive','primary']);
 expect(legacyButtonRole('ghost')).toBe('secondary');
 const {vi}=await import('vitest');const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 vi.stubEnv('MODE','development');vi.stubEnv('DEV',true);
 try{expect(buttonRole('sucess')).toBe('primary');expect(buttonRole('sucess')).toBe('primary');expect(warn).toHaveBeenCalledTimes(1);expect(warn.mock.calls[0][0]).toContain('"sucess"');buttonRole('ghost');expect(warn).toHaveBeenCalledTimes(1);}
 finally{vi.unstubAllEnvs();warn.mockRestore();}
});

it('F15 · confirmação de ação irreversível usa o destrutivo cheio; a comum, o primário',async()=>{
 const {ConfirmDialog}=await import('../patterns/ConfirmDialog.jsx');
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 try{
  act(()=>root.render(<ConfirmDialog open title="Excluir lançamento" tone="danger" confirmLabel="Excluir" onOpenChange={()=>{}}/>));
  const excluir=[...document.querySelectorAll('button')].find(b=>b.textContent==='Excluir');
  expect(excluir.dataset.mrcRole).toBe('destructive-solid');
  act(()=>root.render(<ConfirmDialog open title="Enviar" confirmLabel="Enviar" onOpenChange={()=>{}}/>));
  expect([...document.querySelectorAll('button')].find(b=>b.textContent==='Enviar').dataset.mrcRole).toBe('primary');
 }finally{act(()=>root.unmount());el.remove();}
});

it('F16 · motivo não vale com asChild e não substitui o title existente',()=>{
 const el=document.createElement('div');document.body.append(el);const root=createRoot(el);
 try{
  act(()=>root.render(<><UiButton asChild disabled disabledReason="Sem permissão"><a href="#x">Abrir</a></UiButton><UiButton disabled disabledReason="Sem permissão" title="Excluir" aria-label="Excluir">×</UiButton></>));
  const link=el.querySelector('a'),icon=el.querySelector('button');
  expect(link.tabIndex).toBe(-1);expect(link.hasAttribute('title')).toBe(false);expect(link.hasAttribute('aria-describedby')).toBe(false);
  expect(icon.title).toBe('Excluir');expect(document.getElementById(icon.getAttribute('aria-describedby')).textContent).toBe('Sem permissão');
 }finally{act(()=>root.unmount());el.remove();}
});
