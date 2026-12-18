import {describe, expect, it} from 'vitest';
import {findLinkedOperator} from './auth-user-match.js';

const usuarios = [
  {id: 'vinculado', authUserId: 'auth-a', email: 'ana@obra.com', active: true},
  {id: 'antigo', authUserId: '', email: 'bia@obra.com', active: true},
  {id: 'inativo', authUserId: 'auth-c', email: 'caio@obra.com', active: false},
  {id: 'sem-email', authUserId: '', email: '', active: true},
];

describe('vínculo da sessão com o operador', () => {
  it('encontra pelo authUserId, mesmo com outro e-mail na sessão', () => {
    expect(findLinkedOperator(usuarios, {id: 'auth-a', email: 'outro@x.com'})?.id).toBe('vinculado');
  });
  it('não entrega operador já vinculado a outra conta pelo e-mail', () => {
    expect(findLinkedOperator(usuarios, {id: 'auth-intruso', email: 'ANA@obra.com '})).toBeNull();
  });
  it('conta antiga sem authUserId continua entrando pelo e-mail', () => {
    expect(findLinkedOperator(usuarios, {id: 'auth-b', email: 'Bia@Obra.com'})?.id).toBe('antigo');
  });
  it('conta vinculada a operador desativado não entra por outro cadastro com o mesmo e-mail', () => {
    const lista = [...usuarios, {id: 'outro-caio', authUserId: '', email: 'caio@obra.com', active: true}];
    expect(findLinkedOperator(lista, {id: 'auth-c', email: 'caio@obra.com'})).toBeNull();
  });
  it('ignora inativos, e-mail vazio e sessão ausente', () => {
    expect(findLinkedOperator(usuarios, {id: 'auth-c', email: 'caio@obra.com'})).toBeNull();
    expect(findLinkedOperator(usuarios, {id: 'auth-z', email: ''})).toBeNull();
    expect(findLinkedOperator(usuarios, null)).toBeNull();
  });
});
