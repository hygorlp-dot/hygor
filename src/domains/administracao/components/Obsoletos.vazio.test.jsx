// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it} from 'vitest';
import {VazioObs} from './Obsoletos.jsx';

let host,root;
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('o vazio do arquivo usa o EmptyState da base, com ícone e o mesmo texto',async()=>{
  await act(async()=>root.render(<VazioObs texto="Nenhuma obra concluída ou pausada no arquivo."/>));
  const vazio=host.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(vazio).toBeTruthy();
  expect(vazio.querySelector('.arcd-feedback-state__icon')).toBeTruthy();
  expect(vazio.textContent).toBe('Nenhuma obra concluída ou pausada no arquivo.');
});
