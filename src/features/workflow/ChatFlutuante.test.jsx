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
  expect(enviar.getAttribute('style')).toContain('var(--arcd-surface-elevated)');
});
