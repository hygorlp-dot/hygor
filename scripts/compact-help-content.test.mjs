// @vitest-environment node
import {expect, it} from 'vitest';
import {foldText, unfoldText} from './compact-help-content.mjs';

it('a ajuda compactada volta idêntica, inclusive com ~, espaço antes de pontuação e acentos maiúsculos', () => {
  const content = ['Obra em FOCO: abra "Ações", depois confira.', '~A , b .c ;d : É ~~', 'CPF;CNPJ,RDO.', {'Título': ['À vista', '1.234,56']}];
  expect(JSON.parse(unfoldText(foldText(JSON.stringify(content))))).toEqual(content);
});
