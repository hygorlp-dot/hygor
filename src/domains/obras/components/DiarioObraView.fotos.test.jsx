// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import DiarioObra from './DiarioObraView.jsx';

const api=vi.hoisted(()=>({enviar:vi.fn(),comprimir:vi.fn()}));
vi.mock('../../../api.js',async original=>({...await original(),enviarArquivoOneDrive:api.enviar}));
vi.mock('../../../legacy/files.js',async original=>({...await original(),comprimirImagem:api.comprimir}));

describe('fotos do Diário de obra',()=>{
  let host,root;
  const botao=nome=>[...host.querySelectorAll('button')].find(item=>item.textContent.trim().endsWith(nome));
  const seletorDe=nome=>botao(nome).parentElement.querySelector('input[type="file"]');
  beforeEach(async()=>{
    globalThis.IS_REACT_ACT_ENVIRONMENT=true;
    window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
    host=document.body.appendChild(document.createElement('div'));
    root=createRoot(host);
    await act(async()=>root.render(<DiarioObra data={{obras:[{id:'o1',name:'Obra teste',status:'active'}]}} showToast={vi.fn()} currentUser={{id:'u1',nome:'Eng',role:'engenheiro'}}/>));
    await act(async()=>botao('Novo relatório').click());
  });
  afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

  it('permite escolher imagem da galeria sem forçar a câmera',()=>{
    const galeria=seletorDe('Escolher da galeria');
    expect(galeria.getAttribute('accept')).toBe('image/*');
    expect(galeria.hasAttribute('capture')).toBe(false);
  });

  it('mantém o atalho direto para a câmera',()=>{
    expect(seletorDe('Usar câmera').getAttribute('capture')).toBe('environment');
  });

  const escolher=async nome=>{
    const campo=seletorDe(nome);
    Object.defineProperty(campo,'files',{configurable:true,value:[new File(['x'],'foto.heic',{type:'image/heic'})]});
    await act(async()=>campo.dispatchEvent(new Event('change',{bubbles:true})));
  };

  it('foto que o aparelho não lê explica o motivo e não oferece repetir o envio',async()=>{
    api.comprimir.mockRejectedValueOnce(new Error('Formato de foto não suportado. Use a câmera ou selecione JPG/PNG.'));
    await escolher('Escolher da galeria');
    expect(host.querySelector('[role="alert"]').textContent).toMatch(/Formato de foto não suportado/);
    expect(botao('Tentar enviar foto novamente')).toBeUndefined();
    expect(botao('Escolher da galeria').disabled).toBe(false);
    expect(api.enviar).not.toHaveBeenCalled();
  });

  it('falha no envio da foto da galeria permite tentar de novo',async()=>{
    api.comprimir.mockResolvedValueOnce('data:image/jpeg;base64,eA==');
    api.enviar.mockResolvedValueOnce({ok:false});
    await escolher('Escolher da galeria');
    expect(api.enviar).toHaveBeenCalledTimes(1);
    expect(botao('Tentar enviar foto novamente')).toBeTruthy();
  });
});
