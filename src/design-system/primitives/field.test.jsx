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
