// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import DiarioObra from './DiarioObraView.jsx';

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
});
