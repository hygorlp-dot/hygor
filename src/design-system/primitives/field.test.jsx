import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { Input } from './Input.jsx';
import { Select } from './Select.jsx';
import { Textarea } from './Textarea.jsx';

it('mantém ajuda e erro associados ao campo quando o consumidor também informa uma descrição', () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const field = { description: 'Confira o recorte.', error: 'Corrija o valor informado.', 'aria-describedby': 'origin' };

  try {
    act(() => root.render(<>
      <p id="origin">Origem do registro</p>
      <Input {...field} id="amount" label="Valor" />
      <Select {...field} id="account" label="Conta" options={[{ value: 'a', label: 'Conta A' }]} />
      <Textarea {...field} id="notes" label="Observações" />
    </>));

    for (const id of ['amount', 'account', 'notes']) {
      const control = container.querySelector(`#${id}`);
      expect(control.getAttribute('aria-invalid')).toBe('true');
      expect(control.getAttribute('aria-describedby')?.split(' ').map(ref => document.getElementById(ref)?.textContent)).toEqual([
        'Confira o recorte.', 'Corrija o valor informado.', 'Origem do registro',
      ]);
    }
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

it('afixo "R$" fica dentro do campo sem entrar no valor nem no rótulo', () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const ref = { current: null };
  try {
    act(() => root.render(<Input ref={ref} id="valor" label="Valor mensal" prefix="R$" description="Salário mensal." defaultValue="3200" />));
    const input = container.querySelector('#valor');
    const afixo = container.querySelector('.arcd-affix > span');
    expect(ref.current).toBe(input);
    expect(input.labels[0].textContent).toBe('Valor mensal');
    expect(input.value).toBe('3200');
    expect(afixo.textContent).toBe('R$');
    expect(afixo.getAttribute('aria-hidden')).toBe('true');
    expect(afixo.contains(input)).toBe(false);
    expect(input.getAttribute('aria-describedby').split(' ').map(id => document.getElementById(id)?.textContent)).toEqual(['Salário mensal.']);
    act(() => root.render(<Input id="valor" label="Valor mensal" />));
    expect(container.querySelector('.arcd-affix')).toBeNull();
    expect(container.querySelector('#valor').hasAttribute('aria-describedby')).toBe(false);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
