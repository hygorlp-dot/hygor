import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {ClientStatementActions} from './ClientStatementActions.jsx';
import {PortalPreviewContext} from '../app/PortalPreviewContext.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.unstubAllGlobals();vi.restoreAllMocks();});
const botao=texto=>[...container.querySelectorAll('button')].find(item=>item.textContent.includes(texto));
const INTERNOS=['conversa do cliente','WhatsApp do financeiro'];

it('ao compartilhar sem suporte do aparelho, o cliente recebe o PDF com mensagem que não fala com a equipe interna',async()=>{
  const fetchMock=// Resposta montada à mão: no Node 22 o Response nativo não lê o Blob do jsdom.
  vi.fn(async()=>({ok:true,headers:new Headers({'Content-Disposition':'attachment; filename="prestacao-contas-2026-11.pdf"'}),blob:async()=>new Blob(['%PDF-'],{type:'application/pdf'})}));
  vi.stubGlobal('fetch',fetchMock);
  URL.createObjectURL=vi.fn(()=>'blob:teste');URL.revokeObjectURL=vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  await act(async()=>root.render(<ClientStatementActions projectId="obra-1" month="2026-11"/>));
  expect([...container.querySelectorAll('button')].map(item=>item.textContent)).toEqual(['Baixar prestação de contas','Compartilhar PDF']);
  // Decisão de 27/12/2026: o cliente não prepara e-mail pelo portal (o rascunho saía do Financeiro para ele mesmo).
  expect(container.textContent).not.toMatch(/e-mail/i);
  expect(container.textContent).toContain('Baixe o PDF ou compartilhe pelo aparelho.');
  for(const texto of INTERNOS)expect(container.textContent).not.toContain(texto);
  // Sem compartilhamento no aparelho, o PDF é baixado e a mensagem não cita a equipe interna.
  await act(async()=>botao('Compartilhar PDF').click());
  await vi.waitFor(()=>expect(container.querySelector('[role="status"]')?.textContent).toBe('Este aparelho não compartilha arquivos. O PDF foi baixado.'));
  expect(fetchMock.mock.calls[0][0]).toContain('format=pdf');
  await act(async()=>botao('Baixar prestação de contas').click());
  await vi.waitFor(()=>expect(container.querySelector('[role="status"]')?.textContent).toBe('PDF baixado.'));
  expect(fetchMock.mock.calls.every(([url])=>url.includes('format=pdf')&&!url.includes('email'))).toBe(true);
  expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(2);
  for(const texto of INTERNOS)expect(container.textContent).not.toContain(texto);
});

it('na prévia do administrador as ações ficam desligadas e nada é pedido ao servidor',async()=>{
  const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);
  await act(async()=>root.render(<PortalPreviewContext.Provider value={{}}><ClientStatementActions projectId="obra-1" month="2026-11"/></PortalPreviewContext.Provider>));
  expect([...container.querySelectorAll('button')].every(item=>item.disabled)).toBe(true);
  expect(container.textContent).toContain('Na prévia do administrador o arquivo não é gerado.');
  expect(fetchMock).not.toHaveBeenCalled();
});
