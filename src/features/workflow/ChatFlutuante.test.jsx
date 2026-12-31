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

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{document.documentElement.dataset.theme='noite';container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();delete document.documentElement.dataset.theme;});

it('chat da equipe usa as cores do tema, sem a paleta fixa do WhatsApp (F19)',async()=>{
  const usuarios=[{id:'u1',nome:'Bruno'},{id:'u2',nome:'Ana'}];
  await act(async()=>root.render(<ChatFlutuante currentUser={{id:'u1',nome:'Bruno',role:'user'}} usuarios={usuarios} showToast={()=>{}}/>));
  await act(async()=>container.querySelector('[aria-label="Abrir chat da equipe"]').click());
  await act(async()=>{await Promise.resolve();});
  const texto=container.textContent;
  expect(texto).toContain('Recebido');
  const estilos=[...container.querySelectorAll('[style]')].map(e=>e.getAttribute('style'));
  // O jsdom serializa cor fixa como rgb()/rgba(); cor de tema chega como var(--...).
  for(const estilo of estilos)expect(estilo,estilo).not.toMatch(/rgba?\(/);
  const cabecalho=[...container.querySelectorAll('p')].find(p=>p.textContent==='Comunicação da equipe').closest('div[style]').parentElement;
  expect(cabecalho.getAttribute('style')).toContain('background: var(--arcd-nav-surface)');
  expect(cabecalho.getAttribute('style')).toContain('color: var(--arcd-nav-brand-text)');
  expect(container.querySelector('[aria-label="Minimizar"]').getAttribute('style')).toContain('color: var(--arcd-nav-brand-text)');
  const balao=t=>[...container.querySelectorAll('p')].find(p=>p.textContent.includes(t)).closest('div[style*="padding"]');
  expect(balao('Recebido').getAttribute('style')).toContain('var(--arcd-action-primary-subtle)');
  expect(balao('Bom dia').getAttribute('style')).toContain('var(--arcd-surface-elevated)');
  const mencao=[...container.querySelectorAll('b')].find(b=>b.textContent.includes('Bruno'));
  expect(mencao.getAttribute('style')).toContain('color: var(--arcd-action-primary)');
  const enviar=container.querySelector('[aria-label="Enviar"]');
  // Enviar é o botão da base: a cor vem do contrato do tema, sem estilo próprio, e fica desabilitado sem texto.
  expect(enviar.dataset.mrcRole).toBe('primary');
  expect(enviar.getAttribute('style')).toBeNull();
  expect(enviar.disabled).toBe(true);
});

// Rodada 5: falha de leitura não pode parecer conversa vazia.
const api=await import('../../api.js');
const abrirChat=async(role='user')=>{
  await act(async()=>root.render(<ChatFlutuante currentUser={{id:'u1',nome:'Bruno',role}} usuarios={[{id:'u1',nome:'Bruno'},{id:'u2',nome:'Ana'}]} showToast={()=>{}}/>));
  await act(async()=>container.querySelector('[aria-label="Abrir chat da equipe"]').click());
};
const botaoChat=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);

for(const [caso,falha] of [['o servidor recusa',()=>Promise.resolve({ok:false})],['a rede cai',()=>Promise.reject(new Error('rede'))]])
it(`quando ${caso}, o chat diz que não carregou e Tentar de novo traz a conversa`,async()=>{
  api.listarMensagensChat.mockImplementationOnce(falha);
  await abrirChat();
  expect(container.querySelector('[role="alert"]').textContent).toContain('Não foi possível carregar as mensagens');
  expect(container.textContent).not.toContain('Nenhuma mensagem ainda');
  await act(async()=>botaoChat('Tentar de novo').click());
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.textContent).toContain('Recebido');
  expect(container.textContent).toContain('23/12/2026');
});

it('antes da primeira resposta o chat diz que está carregando, e só depois que está vazio',async()=>{
  let responder;api.listarMensagensChat.mockImplementationOnce(()=>new Promise(resolve=>{responder=resolve;}));
  await abrirChat();
  expect(container.textContent).toContain('Carregando as mensagens');
  await act(async()=>responder({ok:true,mensagens:[],mutados:[]}));
  expect(container.textContent).toContain('Nenhuma mensagem ainda');
});

it('envio que cai libera o campo, mantém o texto e mostra o motivo ali mesmo',async()=>{
  api.enviarMensagemChat.mockRejectedValueOnce(new Error('rede'));
  await abrirChat();
  const campo=container.querySelector('[aria-label="Mensagem"]');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'Olá');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>container.querySelector('[aria-label="Enviar"]').click());
  expect(container.querySelector('[role="alert"]').textContent).toContain('Não foi possível confirmar o envio');
  expect(campo.value).toBe('Olá');
  expect(campo.disabled).toBe(false);
});

it('Esc fecha o chat e devolve o foco ao botão que o abre',async()=>{
  await abrirChat();
  const campo=container.querySelector('[aria-label="Mensagem"]');campo.focus();
  await act(async()=>campo.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
  expect(container.querySelector('[aria-label="Mensagem"]')).toBeNull();
  expect(document.activeElement).toBe(container.querySelector('[aria-label="Abrir chat da equipe"]'));
});

it('conserva avisos com chat fechado, acelera ao abrir e volta ao foco',async()=>{
  const {listarMensagensChat}=await import('../../api.js');
  const showToast=vi.fn();
  const user={id:'u1',nome:'Bruno',role:'user'};
  const scrollOriginal=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"scrollIntoView");
  Object.defineProperty(HTMLElement.prototype,"scrollIntoView",{configurable:true,value:vi.fn()});
  let hidden=false;
  const hiddenMock=vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
  vi.useFakeTimers();
  listarMensagensChat.mockClear();
  const tick=ms=>act(async()=>{await vi.advanceTimersByTimeAsync(ms)});
  const visibility=async value=>{hidden=value; await act(async()=>document.dispatchEvent(new Event('visibilitychange')))};
  try {
    await act(async()=>root.render(<ChatFlutuante currentUser={user} usuarios={[user]} showToast={showToast}/>));
    expect(listarMensagensChat).toHaveBeenCalledTimes(1);
    listarMensagensChat.mockResolvedValueOnce({ok:true,mutados:[],mensagens:[...mensagens,{id:'m4',userId:'u2',userName:'Ana',text:'@Bruno',mentions:[{id:'u1',nome:'Bruno'}],createdAt:'2026-12-23T10:03:00Z'}]});
    await tick(29999);
    expect(listarMensagensChat).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(listarMensagensChat).toHaveBeenCalledTimes(2);
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Ana'),'info');
    await act(async()=>container.querySelector('[aria-label="Abrir chat da equipe"]').click());
    expect(listarMensagensChat).toHaveBeenCalledTimes(3);
    await tick(7999);
    expect(listarMensagensChat).toHaveBeenCalledTimes(3);
    await tick(1);
    expect(listarMensagensChat).toHaveBeenCalledTimes(4);
    await act(async()=>container.querySelector('[aria-label="Minimizar"]').click());
    await tick(29999);
    expect(listarMensagensChat).toHaveBeenCalledTimes(4);
    await tick(1);
    expect(listarMensagensChat).toHaveBeenCalledTimes(5);
    await visibility(true);
    await tick(30000);
    expect(listarMensagensChat).toHaveBeenCalledTimes(6);
    await tick(59999);
    expect(listarMensagensChat).toHaveBeenCalledTimes(6);
    await tick(1);
    expect(listarMensagensChat).toHaveBeenCalledTimes(7);
    await visibility(false);
    expect(listarMensagensChat).toHaveBeenCalledTimes(8);
    await tick(30000);
    expect(listarMensagensChat).toHaveBeenCalledTimes(9);
  } finally {
    if(scrollOriginal) Object.defineProperty(HTMLElement.prototype,"scrollIntoView",scrollOriginal);
    else Reflect.deleteProperty(HTMLElement.prototype,"scrollIntoView");
    hiddenMock.mockRestore();vi.useRealTimers();
  }
});
