import {expect} from '@playwright/test';
import {closeTitleSheet,compactShell,openTitleSheet} from './workspace-navigation.js';

/**
 * Empresa e troca de perfil ("Entrar em Financeiro"/"Voltar a Compras"): no computador ficam no topo;
 * abaixo de 1100 px, na folha que o título abre. `use` recebe onde procurar; a folha fecha ao final.
 */
export async function withHeaderContext(page, use) {
  if(!compactShell(page))return use(page);
  const sheet=await openTitleSheet(page);
  try { return await use(sheet); }
  finally { await closeTitleSheet(page); }
}
const company=root=>root.getByRole('combobox',{name:'Empresa',exact:true});
export const chooseCompany=(page,value)=>withHeaderContext(page,root=>company(root).selectOption(value));
export const expectCompany=(page,value,options)=>withHeaderContext(page,root=>expect(company(root)).toHaveValue(value,options));
export const expectCompanyVisible=(page,options)=>withHeaderContext(page,root=>expect(company(root)).toBeVisible(options));
