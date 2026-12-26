import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {DesktopSidebar} from './DesktopSidebar.jsx';
import {ThemeProvider} from '../../design-system/theme/ThemeProvider.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const props=over=>({
  SIDEBAR_W:240,sidebarResizing:false,sidebarCompacta:false,setSidebarCompacta:vi.fn(),setBuscaAberta:vi.fn(),
  visibleGroups:[{id:'eng_grp',label:'Engenharia',icon:'building',color:'#336699',tabs:['obras','orc']}],
  gruposAbertos:{eng_grp:true},groupBadge:{},activeGroup:{id:'eng_grp'},setGruposAbertos:vi.fn(),toggleGrupo:vi.fn(),
  tab:'orc',tabBadge:{},irPara:vi.fn(),obrasMenuEngenharia:[{id:'o1',name:'Obra Aurora'}],obraAberta:null,
  currentUser:{id:'a',nome:'Admin',role:'admin'},trocarDeUsuario:vi.fn(),sairDoSistema:vi.fn(),
  sidebarWidth:240,setSidebarWidth:vi.fn(),setSidebarResizing:vi.fn(),...over,
});
const render=async p=>act(async()=>root.render(<ThemeProvider><DesktopSidebar {...p}/></ThemeProvider>));
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('marca a aba atual e navega para a aba e para a obra clicadas',async()=>{
  const p=props();
  await render(p);
  expect(botao('Orçamento').getAttribute('aria-current')).toBe('page');
  expect(botao('Obras').getAttribute('aria-current')).toBeNull();
  await act(async()=>botao('Obras').click());
  expect(p.irPara).toHaveBeenCalledWith('obras');
  await act(async()=>botao('Obra Aurora').click());
  expect(p.irPara).toHaveBeenCalledWith('obras','o1');
});

it('o grupo fechado não mostra suas abas e abre pelo cabeçalho',async()=>{
  const p=props({gruposAbertos:{}});
  await render(p);
  expect(botao('Orçamento')).toBeUndefined();
  await act(async()=>botao('Engenharia').click());
  expect(p.toggleGrupo).toHaveBeenCalledWith('eng_grp');
});

// Retângulos fixos: a lista mostra de 0 a 300 px; cada cabeçalho de grupo e cada
// item tem 40 px, na ordem do menu, a partir de 400 px, menos o quanto a lista já rolou.
const comGeometria=()=>{
  const original=Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect=function(){
    if(this.tagName==='NAV')return {top:0,bottom:300,left:0,right:240,width:240,height:300};
    const nav=this.closest('nav');
    if(nav&&this.matches('.nav-item,.nav-grp-hd')){
      const ordem=[...nav.querySelectorAll('.nav-grp-hd,.nav-item')].indexOf(this);
      const top=ordem*40+400-nav.scrollTop;
      return {top,bottom:top+40,left:0,right:240,width:240,height:40};
    }
    return original.call(this);
  };
  return ()=>{Element.prototype.getBoundingClientRect=original;};
};
const eng={id:'eng_grp',label:'Engenharia',icon:'building',color:'#336699',tabs:['obras','orc','plan','rdo']};
const fin={id:'fin_grp',label:'Financeiro',icon:'building',color:'#336699',tabs:['fin']};

it('ao trocar de tela, rola só a lista do menu até o item atual ficar à vista, com o cabeçalho do grupo',async()=>{
  const restaurar=comGeometria();
  try{
    await render(props({visibleGroups:[eng],tab:'rdo'}));
    const nav=container.querySelector('nav');
    const atual=container.querySelector('[aria-current="page"]');
    expect(atual.textContent).toContain('Diário');
    // Cabeçalho (ordem 0), Obras, Orçamento, Planejamento e Diário (ordem 4: 560 a 600 px): rola 300 px.
    expect(nav.scrollTop).toBe(300);
    const r=atual.getBoundingClientRect();
    expect(r.top).toBeGreaterThanOrEqual(0);expect(r.bottom).toBeLessThanOrEqual(300);
    // Volta para um item acima do que está à vista: sobe até mostrar também o cabeçalho do grupo.
    nav.scrollTop=900;
    await render(props({visibleGroups:[eng],tab:'obras'}));
    expect(container.querySelector('[aria-current="page"]').textContent).toContain('Obras');
    expect(nav.scrollTop).toBe(400);
    expect(container.querySelector('.nav-grp-hd').getBoundingClientRect().top).toBe(0);
  }finally{restaurar();}
});

it('abrir outro grupo após rolar mantém o scrollTop',async()=>{
  const restaurar=comGeometria();
  try{
    await render(props({visibleGroups:[eng,fin],gruposAbertos:{eng_grp:true},tab:'rdo'}));
    const nav=container.querySelector('nav');
    nav.scrollTop=123;
    await render(props({visibleGroups:[eng,fin],gruposAbertos:{eng_grp:true,fin_grp:true},tab:'rdo'}));
    expect(container.textContent).toContain('Gestão financeira');
    expect(nav.scrollTop).toBe(123);
    // Fechar e reabrir o grupo da tela atual volta a mostrar o item atual.
    await render(props({visibleGroups:[eng,fin],gruposAbertos:{fin_grp:true},tab:'rdo'}));
    await render(props({visibleGroups:[eng,fin],gruposAbertos:{eng_grp:true,fin_grp:true},tab:'rdo'}));
    const r=container.querySelector('[aria-current="page"]').getBoundingClientRect();
    expect(r.top).toBeGreaterThanOrEqual(0);expect(r.bottom).toBeLessThanOrEqual(300);
  }finally{restaurar();}
});

it('com obra aberta, revela a obra em Obras ativas, a marcação mais específica',async()=>{
  const restaurar=comGeometria();
  try{
    await render(props({visibleGroups:[eng],tab:'obras',obraAberta:'o1'}));
    const marcados=[...container.querySelectorAll('[aria-current="page"]')].map(b=>b.textContent);
    expect(marcados).toEqual(['Obras','Obra Aurora']);
    const r=[...container.querySelectorAll('[aria-current="page"]')].at(-1).getBoundingClientRect();
    expect(r.top).toBeGreaterThanOrEqual(0);expect(r.bottom).toBeLessThanOrEqual(300);
  }finally{restaurar();}
});

it('item atual tem aria-current e o realce de ativo; os demais não',async()=>{
  await render(props({tab:'obras'}));
  const ativos=[...container.querySelectorAll('.nav-item[data-active="true"]')];
  expect(ativos.map(b=>b.textContent)).toEqual(['Obras']);
  expect(ativos[0].getAttribute('aria-current')).toBe('page');
  expect(container.querySelector('nav').getAttribute('aria-label')).toBe('Menu principal');
});
