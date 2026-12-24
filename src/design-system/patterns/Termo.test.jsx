import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Termo} from './Termo.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('o termo explica a sigla ao receber foco ou toque, ligado por aria-describedby',async()=>{
  await act(async()=>root.render(<p>Custo de <Termo dica="Vale-transporte e vale-refeição">VT/VR</Termo></p>));
  const termo=container.querySelector('abbr.mrc-termo');
  expect(termo.tabIndex).toBe(0);
  const dica=document.getElementById(termo.getAttribute('aria-describedby'));
  expect(dica.textContent).toBe('Vale-transporte e vale-refeição');
  expect(dica.dataset.state).toBe('closed');
  await act(async()=>termo.click());
  expect(document.querySelector('[role="tooltip"][data-state="open"]').textContent).toBe('Vale-transporte e vale-refeição');
});
