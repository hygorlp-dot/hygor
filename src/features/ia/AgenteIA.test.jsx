import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',()=>({
  chamarIA:vi.fn(async()=>({ok:false})),
  verificarStatusIA:vi.fn(async()=>({ok:true,configured:true,provider:'gemini',model:'gemini-test',source:'admin',validationStatus:'ok'})),
  configurarGemini:vi.fn(async()=>({ok:true})),
  removerConfiguracaoIA:vi.fn(async()=>({ok:true,configured:false})),
}));

const {AgenteIA,ConfiguracaoIA}=await import('./AgenteIA.jsx');
const api=await import('../../api');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.clearAllMocks();});

const data={obras:[],funcionarios:[],attendance:{},config:{}};

it('agente abre com resposta local, sem chamar a IA remota',async()=>{
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  expect(container.textContent).toContain('Sou o Agente IA da ArcD Obras');
  expect(container.querySelectorAll('textarea,input').length).toBeGreaterThan(0);
  expect(api.chamarIA).not.toHaveBeenCalled();
});

it('configuração da IA mostra o Gemini conectado e o modelo vindo do servidor',async()=>{
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0));});
  expect(api.verificarStatusIA).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('Configurar Gemini');
  expect(container.textContent).toMatch(/Gemini conectado/i);
  expect(container.textContent).toContain('gemini-test');
  expect(container.textContent).toContain('Desconectar');
});
