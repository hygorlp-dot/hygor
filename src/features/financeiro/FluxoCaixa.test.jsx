import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {FluxoCaixa} from './FluxoCaixa.jsx';
import {fmt,monthName} from '../../legacy/format.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.useRealTimers();});

it('mostra seis meses de histórico e três de projeção a partir do mês escolhido',async()=>{
  const data={obras:[],employees:[],terceirizados:[],pedidos:[],notasFiscais:[],medicoes:[]};
  await act(async()=>root.render(<FluxoCaixa data={data} year={2026} month={5}/>));
  const texto=container.textContent;
  for(const m of [0,5,8])expect(texto).toContain(`${monthName(m)}/26`);
  expect(texto).not.toContain(`${monthName(11)}/25`);
  expect(texto).not.toContain(`${monthName(9)}/26`);
});

it('projeta a saída de mão de obra dos meses futuros pela diária, dias úteis e presença de 82%',async()=>{
  vi.useFakeTimers({toFake:['Date']});
  vi.setSystemTime(new Date('2026-06-15T12:00:00'));
  const data={obras:[{id:'o1',name:'Obra',status:'active'}],employees:[{id:'e1',obra:'o1',dailyRate:100,active:true}],terceirizados:[],pedidos:[],notasFiscais:[],medicoes:[],attendance:{}};
  await act(async()=>root.render(<FluxoCaixa data={data} year={2026} month={5}/>));
  // Julho/2026 tem 27 dias de segunda a sábado: 100 × 27 × 0,82.
  expect(container.textContent).toContain(fmt(100*27*0.82));
});
