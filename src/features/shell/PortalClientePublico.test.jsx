import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {PortalClientePublico} from './PortalClientePublico.jsx';
import {ThemeProvider} from '../../design-system/theme/ThemeProvider.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.unstubAllGlobals();});

it('link recusado pelo servidor mostra que o portal não está disponível, com o motivo',async()=>{
  const fetch=vi.fn(async()=>({ok:false,json:async()=>({error:'Link expirado.'})}));
  vi.stubGlobal('fetch',fetch);
  await act(async()=>root.render(<ThemeProvider><PortalClientePublico obraId="o1" token="t1"/></ThemeProvider>));
  await act(async()=>{});
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({action:'client-portal',obraId:'o1',token:'t1'});
  expect(container.textContent).toContain('Este link não está disponível');
  expect(container.textContent).toContain('Link expirado.');
});
