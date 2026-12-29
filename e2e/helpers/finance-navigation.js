import {openFinanceModule as openFinanceModuleDesktop} from '../../scripts/finance-browser-navigation.mjs';
import {compactShell,openScreen} from './workspace-navigation.js';

export {selectFinanceArea,selectFinanceQueue,revealFinanceControl} from '../../scripts/finance-browser-navigation.mjs';

// Abaixo de 1100 px a tela do setor é escolhida pelo título do topo: saíram a caixa
// "Telas de Financeiro" e a faixa `.mobile-subnav` que o script original procura.
export async function openFinanceModule(page,label='Gestão financeira'){
  if(!compactShell(page))return openFinanceModuleDesktop(page,label);
  const finance=page.getByRole('button',{name:'Abrir Financeiro',exact:true});
  if(await finance.getAttribute('aria-current')!=='page')await finance.click();
  await openScreen(page,label);
}
