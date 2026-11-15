import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import ArquivosView from './ArquivosView.jsx';
import {enviarArquivoOneDrive} from '../../api.js';
vi.mock('../../api.js',()=>({enviarArquivoOneDrive:vi.fn()}));
vi.mock('./FilePreview.jsx',()=>({default:()=>null}));
vi.mock('../licenciamento/DossierView.jsx',()=>({default:()=>null}));
let el,root,dispatch,data;
const user={id:'admin',role:'admin',nome:'Admin'};
const find=text=>[...el.querySelectorAll('button')].find(b=>b.textContent===text);
function drop(files,target=el.querySelector('[aria-label="Documentos da obra"]')) {
  const event=new Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:{types:['Files'],files}});act(()=>target.dispatchEvent(event));return event;
}
function mount(currentUser=user){act(()=>root.render(<ArquivosView data={data} currentUser={currentUser} dispatchCommand={dispatch} onRefresh={vi.fn()}/>));}
beforeEach(()=>{el=document.createElement('div');document.body.append(el);root=createRoot(el);dispatch=vi.fn(async()=>({ok:true}));data={obras:[{id:'w',name:'K1-10'}],workFileCabinets:[{obraId:'w',version:0,folders:[{id:'contrato',name:'CONTRATO',parentId:''}],documents:[],history:[]}]};});
afterEach(()=>{act(()=>root.unmount());el.remove();vi.clearAllMocks();});
it('soltar arquivo abre cadastro na pasta atual sem enviar ou gravar automaticamente',async()=>{
  mount();act(()=>find('CONTRATO').click());const file=new File(['contrato'],'contrato.pdf',{type:'application/pdf'});expect(drop([file]).defaultPrevented).toBe(true);
  expect(el.querySelector('input[maxlength="200"]').value).toBe('contrato.pdf');
  expect([...el.querySelectorAll('select')].some(s=>s.value==='contrato')).toBe(true);
  expect(el.textContent).toContain('contrato.pdf');expect(dispatch).not.toHaveBeenCalled();expect(enviarArquivoOneDrive).not.toHaveBeenCalled();
  enviarArquivoOneDrive.mockResolvedValue({ok:true,url:'https://example.org/f.pdf',item:{id:'item'},workspace:{driveId:'drive'}});
  await act(async()=>{el.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(1));});
  expect(enviarArquivoOneDrive).toHaveBeenCalledTimes(1);expect(dispatch.mock.calls[0][0].payload).toMatchObject({folderId:'contrato',name:'contrato.pdf',kind:'file',fileName:'contrato.pdf',obraId:'w'});
});
it('bloqueia vários arquivos, extensão inválida e arquivo grande sem perder o contexto',()=>{
  mount();for(const files of [[new File(['x'],'a.pdf'),new File(['y'],'b.pdf')],[new File(['x'],'a.exe')],[new File([new Uint8Array(3*1024*1024+1)],'a.pdf')]]){drop(files);expect(el.querySelector('form')).toBeNull();expect(el.querySelector('[role="alert"]')).not.toBeNull();}expect(dispatch).not.toHaveBeenCalled();
});
it('respeita pasta somente leitura',()=>{
  data.workFileCabinets[0].folders[0].access={restricted:true,readers:['eng'],editors:[]};mount({id:'eng',role:'engenheiro',obraId:'w'});act(()=>find('CONTRATO').click());drop([new File(['x'],'a.pdf')]);expect(el.querySelector('form')).toBeNull();expect(dispatch).not.toHaveBeenCalled();expect(el.textContent).toContain('permissão');
});
it('cancelar após arrastar não faz upload',()=>{mount();drop([new File(['x'],'a.pdf')]);act(()=>find('Cancelar').click());expect(el.querySelector('form')).toBeNull();expect(enviarArquivoOneDrive).not.toHaveBeenCalled();});
