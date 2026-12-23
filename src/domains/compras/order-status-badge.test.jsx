import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Badge} from '../../legacy/ui.jsx';
import {STATUS_PEDIDO} from './calculations.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

// O selo é montado como em Compras (ComprasView): <Badge tone={meta.tone} color={meta.c}>.
it('situação do pedido sai com tokens de estado do tema, sem cor fixa (F19)',()=>{
  const esperado={rascunho:'neutral',enviado:'info',parcial:'warning',recebido:'success',cancelado:'danger'};
  act(()=>root.render(<>{Object.entries(STATUS_PEDIDO).map(([id,meta])=><Badge key={id} tone={meta.tone} color={meta.c}>{meta.l}</Badge>)}</>));
  const selos=[...container.querySelectorAll('span')];
  expect(selos.map(s=>s.textContent)).toEqual(['Rascunho','Enviado','Parcial','Recebido','Cancelado']);
  for(const [id,tone] of Object.entries(esperado)){
    const selo=selos.find(s=>s.textContent===STATUS_PEDIDO[id].l);
    expect(selo.style.color).toBe(`var(--arcd-${tone}-text)`);
    expect(selo.style.background).toBe(`var(--arcd-${tone}-surface)`);
    // O filete do cartão e o texto da lista usam a mesma cor, também por token.
    expect(STATUS_PEDIDO[id].c).toMatch(/^var\(--arcd-/);
  }
});

it('selo com cor por variável CSS ganha fundo por color-mix, não "var(...)1F" inválido',()=>{
  act(()=>root.render(<Badge color="var(--arcd-info-text)">Info</Badge>));
  const selo=container.querySelector('span');
  expect(selo.style.color).toBe('var(--arcd-info-text)');
  expect(selo.style.background).toContain('color-mix(in srgb, var(--arcd-info-text) 12%, transparent)');
});

it('impacto alto no painel usa a cor de erro do tema (tone danger)',()=>{
  act(()=>root.render(<Badge tone="danger">alto</Badge>));
  const selo=container.querySelector('span');
  expect(selo.dataset.tone).toBe('danger');
  expect(selo.style.color).toBe('var(--arcd-danger-text)');
  expect(selo.style.background).toBe('var(--arcd-danger-surface)');
});
