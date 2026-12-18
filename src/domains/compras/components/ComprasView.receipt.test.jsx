import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { data as fixture, profile } from '../../../../scripts/fixtures/workflow-priorities-data.mjs';
import { applyOperationalCommand } from '../../sync/operational-commands.js';
import Compras from './ComprasView.jsx';

vi.mock('../../../features/workflow/attempt-store.js', () => ({
  attemptStore: { protect: async () => 'test-receipt', resolve: async () => {} },
}));

vi.mock('../../../hooks/useBreakpoint.js', () => ({
  useBreakpoint: () => ({ isDesktop: true, pick: (_mobile, _tablet, desktop) => desktop, cols: () => '1fr' }),
}));

it('envia a versão conferida no modal e preserva o estoque se o pedido já mudou', async () => {
  const initial = structuredClone(fixture);
  const order = initial.pedidos[0];
  Object.assign(order, { version: 3, status: 'enviado' });
  const item = order.itens[0];
  const unit = initial.materiais.find(material => material.id === item.materialId).unidade;
  Object.assign(item, { qtd: 10, qtdRecebida: 0, unidadeRef: unit, unidadeCompra: unit, fatorConversao: 1 });
  initial.condominios = [];
  const updated = structuredClone(initial);
  updated.pedidos[0].version = 4;
  updated.pedidos[0].itens[0].qtdRecebida = 1;
  let submitted;
  const operations = vi.fn(async build => {
    const command = await build(updated);
    submitted = command;
    const result = applyOperationalCommand(updated, command);
    return { ...result, status: result.ok ? 200 : 409 };
  });
  const showToast = vi.fn();
  const section = document.createElement('div');
  document.body.append(section);
  const root = createRoot(section);

  try {
    await act(async () => root.render(<Compras data={initial} currentUser={profile} update={() => {}} showToast={showToast} dispatchCommand={operations} />));
    const receive = [...section.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === `Receber materiais · ${order.numero}`);
    expect(receive).toBeDefined();
    await act(async () => receive.click());
    const dialog = document.querySelector('[role="dialog"]');
    const quantity = dialog.querySelector('input[type="number"]');
    const originalValue = quantity.value;
    const confirm = [...dialog.querySelectorAll('button')].find(button => button.textContent.includes('Dar entrada no estoque'));
    await act(async () => confirm.click());

    expect(operations).toHaveBeenCalledTimes(1);
    expect(submitted.expectedVersion).toBe(3);
    const outcome = await operations.mock.results[0].value;
    expect(outcome).toMatchObject({ ok: false, status: 409, reason: expect.stringMatching(/pedido.*alterado/i) });
    expect(quantity.value).toBe(originalValue);
    expect(dialog.querySelector('[role="alert"]').textContent).toMatch(/pedido.*alterado/i);
    expect(updated.pedidos[0].itens[0].qtdRecebida).toBe(1);
    expect(updated.movEstoque).toEqual(initial.movEstoque);
    const overwrittenVersion = applyOperationalCommand(updated, { ...submitted, expectedVersion: 4 });
    expect(overwrittenVersion.ok).toBe(true);
    expect(overwrittenVersion.data.pedidos[0].itens[0].qtdRecebida).toBe(11);
  } finally {
    await act(async () => root.unmount());
    section.remove();
  }
});
