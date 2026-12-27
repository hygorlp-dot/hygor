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
it('bloqueia extensão inválida e arquivo grande sem perder o contexto',()=>{
  mount();for(const files of [[new File(['x'],'a.exe')],[new File([new Uint8Array(3*1024*1024+1)],'a.pdf')]]){drop(files);expect(el.querySelector('form')).toBeNull();expect(el.querySelector('[role="alert"]')).not.toBeNull();}expect(dispatch).not.toHaveBeenCalled();
});
it('respeita pasta somente leitura',()=>{
  data.workFileCabinets[0].folders[0].access={restricted:true,readers:['eng'],editors:[]};mount({id:'eng',role:'engenheiro',obraId:'w'});act(()=>find('CONTRATO').click());drop([new File(['x'],'a.pdf')]);expect(el.querySelector('form')).toBeNull();expect(dispatch).not.toHaveBeenCalled();expect(el.textContent).toContain('permissão');
});
it('cancelar após arrastar não faz upload',()=>{mount();drop([new File(['x'],'a.pdf')]);act(()=>find('Cancelar').click());expect(el.querySelector('form')).toBeNull();expect(enviarArquivoOneDrive).not.toHaveBeenCalled();});

it('lote envia vários arquivos com uma confirmação e retoma sem repetir envios confirmados',async()=>{
 mount();act(()=>find('CONTRATO').click());const files=[new File(['a'],'a.pdf'),new File(['b'],'b.pdf')];drop(files);
 expect(el.textContent).toContain('Adicionar arquivos em lote');expect(dispatch).not.toHaveBeenCalled();
 enviarArquivoOneDrive.mockResolvedValueOnce({ok:true,url:'https://example.org/a.pdf',item:{id:'a'}}).mockResolvedValueOnce({ok:false,error:'OneDrive indisponível'}).mockResolvedValueOnce({ok:true,url:'https://example.org/b.pdf',item:{id:'b'}});
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(enviarArquivoOneDrive).toHaveBeenCalledTimes(2));});
 expect(dispatch).not.toHaveBeenCalled();expect(enviarArquivoOneDrive).toHaveBeenCalledTimes(2);
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(1));});
 expect(enviarArquivoOneDrive).toHaveBeenCalledTimes(3);expect(dispatch.mock.calls[0][0]).toMatchObject({type:'ARQUIVOS_LOTE_ADICIONADO',expectedVersion:0,payload:{obraId:'w',folderId:'contrato'}});
 expect(dispatch.mock.calls[0][0].payload.documents.map(d=>d.name)).toEqual(['a.pdf','b.pdf']);
});
it('cancelar um lote antes de enviar não altera documentos',()=>{mount();drop([new File(['x'],'a.pdf'),new File(['y'],'b.pdf')]);act(()=>find('Cancelar').click());expect(dispatch).not.toHaveBeenCalled();expect(enviarArquivoOneDrive).not.toHaveBeenCalled();});

it('resposta de gravação perdida permite repetir o mesmo lote após atualizar a versão',async()=>{
 mount();drop([new File(['a'],'a.pdf'),new File(['b'],'b.pdf')]);
 enviarArquivoOneDrive.mockResolvedValue({ok:true,url:'https://example.org/file.pdf',item:{id:'stored'}});
 dispatch.mockResolvedValueOnce({ok:false,reason:'Resposta perdida'}).mockResolvedValueOnce({ok:true});
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(1));});
 const first=dispatch.mock.calls[0][0];expect(first.idempotencyKey).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);data={...data,workFileCabinets:[{...data.workFileCabinets[0],version:1}]};mount();
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(2));});
 expect(enviarArquivoOneDrive).toHaveBeenCalledTimes(2);expect(dispatch.mock.calls[1][0].idempotencyKey).toBe(first.idempotencyKey);expect(dispatch.mock.calls[1][0].expectedVersion).toBe(1);expect(dispatch.mock.calls[1][0].payload.documents).toEqual(first.payload.documents);
});

it('trocar de pasta com arquivo escolhido pergunta antes de descartar',async()=>{
 const pergunta=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
 mount();drop([new File(['x'],'a.pdf')]);
 await act(async()=>find('CONTRATO').click());
 expect(el.querySelector('form')).not.toBeNull();
 await act(async()=>find('CONTRATO').click());
 expect(el.querySelector('form')).toBeNull();expect(pergunta).toHaveBeenCalledTimes(2);
 pergunta.mockRestore();
});

it('sem documentos, o vazio oferece adicionar arquivos, sem filtro nem contador zerado, e as ações raras ficam no menu',()=>{
 mount();
 const menu=el.querySelector('summary[aria-label="Mais ações dos arquivos"]').closest('details');
 expect([...menu.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Adicionar link ou documento','Criar pastas padrão','Atualizar']);
 expect(el.querySelector('input[type="search"]')).toBeNull();expect(el.textContent).not.toContain('0 documentos');
 act(()=>[...el.querySelectorAll('button')].filter(b=>b.textContent==='Adicionar arquivos').at(-1).click());
 expect(el.textContent).toContain('Adicionar arquivos em lote');
});

it('erro recebe o foco para não ficar fora da vista',()=>{
 mount();drop([new File(['x'],'a.exe')]);
 expect(document.activeElement).toBe(el.querySelector('[role="alert"]'));
});

it('Dossiê é uma aba só para quem acessa Licenciamento',()=>{
 mount();act(()=>find('Dossiê de licenciamento').click());
 expect(find('Dossiê de licenciamento').getAttribute('aria-current')).toBe('page');
 mount({id:'m',role:'mestre',obraId:'w'});
 expect(find('Dossiê de licenciamento')).toBeUndefined();
});

const planta={id:'d1',name:'Planta',folderId:'',revisions:[{id:'r1',label:'R01',kind:'link',url:'https://example.org/p'}]};
async function mover(destino){
 data.workFileCabinets[0].documents=[planta];mount();act(()=>find('Planta').click());
 const campo=[...el.querySelectorAll('.work-files-detail select')].at(-1);
 await act(async()=>{campo.value=destino;campo.dispatchEvent(new Event('change',{bubbles:true}));});
}
it('mover um documento oferece Desfazer, que devolve à pasta anterior',async()=>{
 await mover('contrato');
 expect(el.querySelector('.work-files-status').textContent).toContain('Movido para CONTRATO.');
 const levarPara=folderId=>{data={...data,workFileCabinets:[{...data.workFileCabinets[0],documents:[{...planta,folderId}]}]};mount();};
 // Outra pessoa moveu depois: não há o que desfazer aqui.
 levarPara('outra');expect(find('Desfazer')).toBeUndefined();
 levarPara('contrato');
 await act(async()=>find('Desfazer').click());
 expect(dispatch.mock.calls[1][0]).toMatchObject({type:dispatch.mock.calls[0][0].type,payload:{id:'d1',folderId:''}});
 expect(find('Desfazer')).toBeUndefined();
});
it('falha ao gravar oferece Tentar de novo com o mesmo comando',async()=>{
 dispatch.mockResolvedValueOnce({ok:false,reason:'Sem conexão'});
 await mover('contrato');
 expect(el.querySelector('[role="alert"]').textContent).toContain('Sem conexão');
 await act(async()=>find('Tentar de novo').click());
 expect(dispatch.mock.calls[1][0].payload).toEqual(dispatch.mock.calls[0][0].payload);
 expect(dispatch.mock.calls[1][0].idempotencyKey).toBe(dispatch.mock.calls[0][0].idempotencyKey);
 expect(el.querySelector('[role="alert"]')).toBeNull();
});
it('arquivo acima do limite oferece adicionar o link ali mesmo',()=>{
 mount();drop([new File([new Uint8Array(3*1024*1024+1)],'a.pdf')]);
 expect(find('Tentar de novo')).toBeUndefined();
 act(()=>find('Adicionar link').click());
 expect(el.querySelector('form').textContent).toContain('Endereço do link');
});

// Revisão da Etapa 2: a chave do lote considera a composição; retirar um arquivo depois de uma resposta perdida é outro comando.
it('retirar um arquivo do lote depois de uma resposta perdida troca a chave do comando',async()=>{
 mount();drop([new File(['a'],'a.pdf'),new File(['b'],'b.pdf'),new File(['c'],'c.pdf')]);
 enviarArquivoOneDrive.mockResolvedValue({ok:true,url:'https://example.org/file.pdf',item:{id:'stored'}});
 dispatch.mockResolvedValue({ok:false,reason:'Resposta perdida'});
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(1));});
 await act(async()=>el.querySelector('button[aria-label="Retirar b.pdf"]').click());
 await act(async()=>{find('Enviar arquivos').click();await vi.waitFor(()=>expect(dispatch).toHaveBeenCalledTimes(2));});
 const [primeiro,segundo]=dispatch.mock.calls.map(([comando])=>comando);
 expect(segundo.payload.documents.map(d=>d.name)).toEqual(['a.pdf','c.pdf']);
 expect(segundo.idempotencyKey).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);
 expect(segundo.idempotencyKey).not.toBe(primeiro.idempotencyKey);
});
