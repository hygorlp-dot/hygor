import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { data as fixture, profile } from '../../../../scripts/fixtures/workflow-priorities-data.mjs';
import { setWorkContextObra } from '../../../features/workflow/work-context.js';
import Compras from './ComprasView.jsx';

vi.mock('../../../hooks/useBreakpoint.js', () => ({
  useBreakpoint: () => ({ isDesktop: true, pick: (_mobile, _tablet, desktop) => desktop, cols: () => '1fr' }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, section;
afterEach(() => { act(() => root?.unmount()); section?.remove(); act(() => setWorkContextObra('')); });

it('fila vazia oferece a mesma ação principal, com o mesmo nome, e não repete o escopo', async () => {
  const data = { ...structuredClone(fixture), solicitacoes: [], solicitacoesCompra: [], cotacoes: [], pedidos: [] };
  act(() => setWorkContextObra(''));
  section = document.createElement('div'); document.body.append(section); root = createRoot(section);
  await act(async () => root.render(<Compras data={data} currentUser={profile} update={() => {}} showToast={() => {}} dispatchCommand={vi.fn()} />));
  const vazio = section.querySelector('.purchase-workspace .arcd-feedback-state[data-state="empty"]');
  expect(vazio?.querySelector('h3')?.textContent).toBe('Nenhuma compra em andamento');
  const acoes = [...vazio.querySelectorAll('button')].map(botao => botao.textContent.trim());
  expect(acoes).toEqual(['Nova solicitação']);
  expect(section.textContent).not.toContain('Começar uma solicitação');
  expect(vazio.textContent).not.toContain('Recorte');
  // A ação do vazio tem o mesmo nome de uma ação principal visível fora dele.
  const fora = [...section.querySelectorAll('button')].filter(botao => !vazio.contains(botao)).map(botao => botao.textContent.trim());
  expect(fora).toContain('Nova solicitação');
});
