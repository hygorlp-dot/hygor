// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import BatchFileForm from './BatchFileForm.jsx';

let host,root;
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});
const botao=nome=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===nome||b.getAttribute('aria-label')===nome);

// L49 (27/12/2026): um arquivo recusado sai sozinho do lote; os demais seguem sem cancelar tudo.
it('arquivo recusado sai do lote por Retirar e os demais são enviados',async()=>{
  const bom=new File(['x'],'planta.pdf',{type:'application/pdf'}),ruim=new File(['x'],'programa.exe',{type:'application/x-msdownload'}),outro=new File(['x'],'corte.pdf',{type:'application/pdf'});
  const onSave=vi.fn();
  await act(async()=>root.render(<BatchFileForm files={[bom,ruim,outro]} folderName="Projetos" busy={false} progress={{}} onSave={onSave} onCancel={vi.fn()}/>));
  await act(async()=>botao('Enviar arquivos').click());
  expect(onSave).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]').textContent).toContain('programa.exe');
  await act(async()=>botao('Retirar programa.exe').click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect([...host.querySelectorAll('li strong')].map(el=>el.textContent)).toEqual(['planta.pdf','corte.pdf']);
  await act(async()=>botao('Enviar arquivos').click());
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onSave.mock.calls[0][0].map(item=>item.file)).toEqual([bom,outro]);
});
