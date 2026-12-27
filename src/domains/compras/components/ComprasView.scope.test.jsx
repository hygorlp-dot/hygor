import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { data as fixture, profile } from '../../../../scripts/fixtures/workflow-priorities-data.mjs';
import { WorkContextStamp } from '../../../features/workflow/WorkContextStamp.jsx';
import { setWorkContextObra, workContextObraId } from '../../../features/workflow/work-context.js';
import Compras from './ComprasView.jsx';

vi.mock('../../../hooks/useBreakpoint.js', () => ({
  useBreakpoint: () => ({ isDesktop: true, pick: (_mobile, _tablet, desktop) => desktop, cols: () => '1fr' }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, section;
afterEach(() => { act(() => root?.unmount()); section?.remove(); act(() => setWorkContextObra('')); });

it('Compras não tem controle local que mude a Obra em foco: o topo escolhe e a nota diz o escopo', async () => {
  const data = structuredClone(fixture);
  const obras = data.obras.filter(obra => obra.status !== 'done');
  act(() => setWorkContextObra(''));
  section = document.createElement('div'); document.body.append(section); root = createRoot(section);
  await act(async () => root.render(<><WorkContextStamp obras={obras} todasObras={data.obras} /><Compras data={data} currentUser={profile} update={() => {}} showToast={() => {}} dispatchCommand={vi.fn()} /></>));
  const topo = section.querySelector('[data-testid="work-context-stamp"] select');
  const nota = () => section.querySelector('#cmp-escopo');
  expect(topo.value).toBe('');
  expect(nota().textContent).toBe('Escopo: Todas as obras · segue a Obra em foco');
  // Nenhum select dentro de Compras muda a Obra em foco.
  for (const select of section.querySelectorAll('.purchase-workspace select, .workspace-command-bar select')) {
    const option = [...select.options].find(item => !item.disabled && item.value !== select.value);
    if (!option) continue;
    const before = select.value;
    act(() => { select.value = option.value; select.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(workContextObraId()).toBe('');
    act(() => { select.value = before; select.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  expect([...section.querySelectorAll('main select, .purchase-workspace select, .workspace-command-bar select')].some(select => select.labels?.[0]?.textContent.trim().startsWith('Obra'))).toBe(false);
  // O topo continua escolhendo a obra de Compras.
  const alvo = obras[0];
  act(() => { topo.value = alvo.id; topo.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(workContextObraId()).toBe(alvo.id);
  expect(nota().textContent).toBe(`Escopo: Obra ${alvo.name} · segue a Obra em foco`);
});
