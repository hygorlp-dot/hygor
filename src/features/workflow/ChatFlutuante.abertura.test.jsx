import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

const mensagens=[
  {id:'m1',userId:'u2',userName:'Ana',text:'Bom dia @Bruno',mentions:[{id:'u1',nome:'Bruno'}],createdAt:'2026-12-23T10:00:00Z'},
  {id:'m2',userId:'u2',userName:'Ana',text:'',attachment:{url:'https://exemplo.test/a.pdf',name:'medição.pdf',type:'application/pdf'},createdAt:'2026-12-23T10:01:00Z'},
  {id:'m3',userId:'u1',userName:'Bruno',text:'Recebido',createdAt:'2026-12-23T10:02:00Z'},
];
vi.mock('../../api.js',()=>({
  listarMensagensChat:vi.fn(async()=>({ok:true,mensagens,mutados:[]})),
  enviarMensagemChat:vi.fn(async()=>({ok:true})),apagarMensagemChat:vi.fn(async()=>({ok:true})),
  silenciarUsuarioChat:vi.fn(async()=>({ok:true})),dessilenciarUsuarioChat:vi.fn(async()=>({ok:true})),
  subirAnexoChat:vi.fn(async()=>({ok:true})),
}));
vi.mock('../../components/CompanyAsset.jsx',()=>({
  CompanyAssetLink:({children,...props})=><a {...props}>{children}</a>,
  CompanyAssetImage:props=><img alt="" {...props}/>,
}));

const {ChatFlutuante}=await import('./ChatFlutuante.jsx');
const {ABRIR_CHAT_EVENT}=await import('./chat-events.js');

// V-06 e V-09: Comunicação abre o chat pelo evento; o foco vai para o campo Mensagem
// e o ouvinte sai quando o chat é desmontado.
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{container.remove();});

it('o evento abre o chat com o foco no campo Mensagem e o ouvinte sai ao desmontar',async()=>{
  const remover=vi.spyOn(window,'removeEventListener');
  await act(async()=>root.render(<ChatFlutuante currentUser={{id:'u1',nome:'Bruno',role:'user'}} usuarios={[{id:'u1',nome:'Bruno'},{id:'u2',nome:'Ana'}]} showToast={()=>{}}/>));
  expect(document.querySelector('[aria-label="Mensagem"]')).toBeNull();
  await act(async()=>{window.dispatchEvent(new CustomEvent(ABRIR_CHAT_EVENT));});
  await act(async()=>{await Promise.resolve();});
  const campo=document.querySelector('[aria-label="Mensagem"]');
  expect(campo).not.toBeNull();
  expect(document.activeElement).toBe(campo);
  expect(document.querySelector('[aria-label="Fechar chat da equipe"]')?.getAttribute('aria-expanded')).toBe('true');
  await act(async()=>root.unmount());
  expect(remover.mock.calls.some(([tipo])=>tipo===ABRIR_CHAT_EVENT)).toBe(true);
  remover.mockRestore();
  // Depois de desmontado, o evento não abre nada nem quebra.
  await act(async()=>{window.dispatchEvent(new CustomEvent(ABRIR_CHAT_EVENT));});
  expect(document.querySelector('[aria-label="Mensagem"]')).toBeNull();
});
