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
const flush=()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,0));});
const button=label=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(label));
const engines=()=>[...container.querySelectorAll('[data-agent-engine]')].map(el=>el.textContent);

it('agente abre com resposta local marcada como tal, sem chamar a IA remota e sem Copiar',async()=>{
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await flush();
  expect(container.textContent).toContain('Sou o agente de IA do MARCELL');
  expect(container.textContent).not.toMatch(/ArcD|\/api\/ai-agent/);
  expect(engines()).toEqual(['Resposta do próprio sistema']);
  expect(button('Copiar')).toBeUndefined();
  expect(api.chamarIA).not.toHaveBeenCalled();
});

it('a resposta da IA generativa mostra o motor e libera Copiar',async()=>{
  api.chamarIA.mockResolvedValueOnce({ok:true,answer:'Tudo em dia.'});
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await act(async()=>button('Resumo da folha e pagamento').click());
  await flush();
  expect(container.textContent).toContain('Tudo em dia.');
  expect(engines().at(-1)).toBe('Resposta da IA do Google');
  expect(button('Copiar')).toBeTruthy();
});

it('sem resposta da IA, usa a análise local e diz o motivo',async()=>{
  api.chamarIA.mockResolvedValueOnce({ok:false,error:'Cota atingida.'});
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await act(async()=>button('Resumo da folha e pagamento').click());
  await flush();
  expect(engines().at(-1)).toBe('Resposta do próprio sistema · a IA do Google não respondeu: Cota atingida.');
});

it('IA não configurada: avisa e leva para a Integração de IA',async()=>{
  api.verificarStatusIA.mockResolvedValueOnce({ok:true,configured:false});
  const onTab=vi.fn();
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={onTab} currentUser={{id:'a',role:'admin'}}/>));
  await flush();
  expect(container.textContent).toContain('IA do Google não conectada');
  await act(async()=>button('Abrir Integração de IA').click());
  expect(onTab).toHaveBeenCalledWith('ia_config');
});

it('prioridade de cadastro traz o nome e o atalho para a tela que resolve',async()=>{
  const onTab=vi.fn();
  const comPendencia={...data,obras:[{id:'o1',name:'Obra Aurora',status:'active'}],employees:[{id:'e1',name:'Joana Pedreira',obra:'o1',active:true}]};
  await act(async()=>root.render(<AgenteIA data={comPendencia} showToast={()=>{}} onTab={onTab} currentUser={{id:'a',role:'admin'}}/>));
  await flush();
  expect(container.textContent).toContain('Joana Pedreira (falta função, data de admissão, diária)');
  expect(container.textContent).toContain('área (m²)');
  await act(async()=>button('Abrir Equipes').click());
  expect(onTab).toHaveBeenCalledWith('equipe');
});

it('integração de IA mostra o Gemini conectado e o modelo vindo do servidor',async()=>{
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await flush();
  expect(api.verificarStatusIA).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('Integração de IA');
  expect(container.textContent).toMatch(/Gemini conectado/i);
  expect(container.textContent).toContain('gemini-test');
  expect(container.textContent).toContain('Desconectar');
});

it('falha sem motivo também é dita, com Tentar de novo; Limpar conversa volta ao início',async()=>{
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await flush();
  await act(async()=>button('Resumo da folha e pagamento').click());
  await flush();
  expect(engines().at(-1)).toBe('Resposta do próprio sistema · a IA do Google não respondeu');
  api.chamarIA.mockResolvedValueOnce({ok:true,answer:'Agora sim.'});
  await act(async()=>button('Tentar de novo com IA').click());
  await flush();
  expect(container.textContent).toContain('Agora sim.');
  expect(button('Tentar de novo com IA')).toBeUndefined();
  await act(async()=>button('Limpar conversa').click());
  expect(container.textContent).not.toContain('Agora sim.');
  expect(button('Limpar conversa')).toBeUndefined();
});

it('Desconectar só remove a chave depois da confirmação',async()=>{
  const pergunta=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await flush();
  await act(async()=>button('Desconectar').click());
  expect(api.removerConfiguracaoIA).not.toHaveBeenCalled();
  await act(async()=>button('Desconectar').click());
  await flush();
  expect(api.removerConfiguracaoIA).toHaveBeenCalledTimes(1);
  pergunta.mockRestore();
});

it('falha ao verificar não diz que a IA está sem configuração e permite tentar de novo',async()=>{
  api.verificarStatusIA.mockResolvedValueOnce({ok:false,error:'Sem conexão.'});
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await flush();
  expect(container.textContent).toContain('Não foi possível verificar');
  expect(container.textContent).not.toContain('ainda não conectada');
  await act(async()=>button('Tentar de novo').click());
  await flush();
  expect(container.textContent).toContain('Gemini conectado');
});

it('Parar descarta a resposta que chega depois; Desfazer devolve a conversa apagada',async()=>{
  let responder;api.chamarIA.mockImplementationOnce(()=>new Promise(r=>{responder=r;}));
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await act(async()=>button('Resumo da folha e pagamento').click());
  await act(async()=>button('Parar').click());
  expect(container.textContent).toContain('Resposta interrompida.');
  await act(async()=>responder({ok:true,answer:'Chegou tarde.'}));
  expect(container.textContent).not.toContain('Chegou tarde.');
  await act(async()=>button('Limpar conversa').click());
  expect(container.textContent).not.toContain('Resposta interrompida.');
  await act(async()=>button('Desfazer').click());
  expect(container.textContent).toContain('Resposta interrompida.');
});

it('sem pendência, a abertura diz o que foi conferido e o que ficou de fora',async()=>{
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  expect(container.textContent).toContain('Sem pendência de ponto, liberação ou cadastro. Compras e Comercial não entram nesta checagem.');
  expect(container.textContent).not.toContain('alertas críticos');
  await act(async()=>button('Quais são as prioridades de hoje?').click());
  expect(container.textContent).not.toContain('Prioridades sugeridas');
});

it('a chave colada pode ser conferida, e sem chave o motivo do bloqueio fica escrito',async()=>{
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await flush();
  expect(container.textContent).toContain('Cole a chave para validar.');
  const campo=container.querySelector('input');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,'chave-de-teste');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(campo.type).toBe('password');
  await act(async()=>button('Mostrar chave').click());
  expect(container.querySelector('input').type).toBe('text');
});

// Crítica de 25/12/2026: o aviso de privacidade do nível gratuito vem em destaque, antes do campo da chave.
it('o aviso de privacidade do nível gratuito aparece em destaque antes do campo da chave',async()=>{
  await act(async()=>root.render(<ConfiguracaoIA showToast={()=>{}}/>));
  await flush();
  const aviso=container.querySelector('[data-ia-privacy-notice]');
  expect(aviso).not.toBeNull();
  expect(aviso.textContent).toContain('entradas e respostas podem ser usadas');
  expect(aviso.querySelector('[data-alert-icon]')).not.toBeNull();
  const campo=container.querySelector('input[type="password"]');
  expect(aviso.compareDocumentPosition(campo)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('sem a IA do Google, a resposta diz o que foi entendido quando a pergunta é vaga ou tem dois assuntos',async()=>{
  await act(async()=>root.render(<AgenteIA data={data} showToast={()=>{}} onTab={()=>{}}/>));
  await flush();
  const perguntar=async texto=>{
    const campo=container.querySelector('form input');
    await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,texto);campo.dispatchEvent(new Event('input',{bubbles:true}));});
    await act(async()=>button('Enviar').click());await flush();
    return container.querySelector('[role="log"]').lastElementChild.textContent;
  };
  expect(await perguntar('como estão as obras?')).toContain('Entendi que a pergunta é sobre custo por obra. Também respondo sobre');
  expect(await perguntar('ponto e folha')).toContain('Entendi que a pergunta é sobre ponto. Para folha, pergunte em separado.');
  expect(await perguntar('resumo da folha')).not.toContain('Entendi');
  // "Obra" não esconde mais o assunto que a pergunta traz.
  expect(await perguntar('folha das obras')).not.toContain('custo por obra');
});
