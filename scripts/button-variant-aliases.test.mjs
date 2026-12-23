import {describe,expect,it} from 'vitest';
import {findButtonVariantAliases,migrateButtonVariants} from './button-variant-aliases.mjs';

describe('apelidos de variante do botão (F3)',()=>{
  it('converte literais conforme a API: ghost do Btn é secundário, do Button é discreto',()=>{
    const before=`<Btn v="ghost" onClick={()=>a>b}>Voltar</Btn>
<StandardButton variant="outline" size="sm">Filtrar</StandardButton>
<Button variant='ghost'>Mais</Button><Btn v="danger">Excluir</Btn><Btn v="success">Salvar</Btn>`;
    const {source,changed}=migrateButtonVariants(before);
    expect(changed).toBe(5);
    expect(source).toBe(`<Btn v="secondary" onClick={()=>a>b}>Voltar</Btn>
<StandardButton variant="secondary" size="sm">Filtrar</StandardButton>
<Button variant='quiet'>Mais</Button><Btn v="destructive">Excluir</Btn><Btn v="primary">Salvar</Btn>`);
  });
  it('não mexe em expressões, em outros componentes nem em nomes canônicos',()=>{
    const source=`<Btn v={status==="danger"?"danger":"ghost"}>A</Btn><Badge variant="success"/><Alert variant="warning"/><Button variant="secondary">B</Button>`;
    expect(findButtonVariantAliases(source)).toEqual([]);
    expect(migrateButtonVariants(source).source).toBe(source);
  });
});
