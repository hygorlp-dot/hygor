// Executado no contexto do navegador. O inventário descreve somente o DOM do estado aberto.
export function inventoryComponents() {
  const main = document.querySelector('.arcd-main, main') || document.body;
  const matches = {
    headings: 'h1,h2,h3,h4,[role="heading"]',
    text: 'p,small,label,legend,dt,dd,time',
    controls: 'select,textarea,input:not([type="hidden"]),[role="combobox"],[role="switch"]',
    fields: '[data-mrc-field],.mrc-dialog-fields__row',
    buttons: 'button,[role="button"]',
    navigation: 'nav,aside[aria-label],[role="tablist"],[role="tab"],[role="menu"],[role="menuitem"],[aria-current],.app-breadcrumb,.record-more>summary,.tab-row__mobile select',
    tables: 'table,[role="table"],[role="grid"]',
    cells: 'th,td,[role="cell"],[role="columnheader"]',
    surfaces: 'article,.mrc-box,.mrc-kpi-strip,[role="dialog"],[role="alertdialog"],[role="alert"],[role="status"],[role="tooltip"],.arcd-badge,.arcd-empty-state,[data-slot="badge"],[data-slot="card"]',
  };
  const shared = '.mrc-button,.arcd-button,[data-mrc-control],[data-mrc-field],.arcd-check__input,.arcd-choice-control,.arcd-data-table__table,.mrc-box,.mrc-kpi-strip,.arcd-badge,.arcd-empty-state,.arcd-record-action,.arcd-control,.record-more>summary';
  const visible = node => node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
  const describe = (node, group) => {
    const style = getComputedStyle(node);
    const marker = [...node.classList].filter(name => /^(arcd-|mrc-|portal-|client-|nav-|app-)/.test(name)).slice(0, 4).join('.');
    const control = node.matches(shared);
    const variant = node.getAttribute('data-mrc-role') || node.getAttribute('data-variant') || node.getAttribute('type');
    const size = node.getAttribute('data-mrc-size') || node.getAttribute('data-size');
    const geometry = /controls|buttons|fields/.test(group);
    const layout = geometry || /navigation|surfaces|tables/.test(group);
    const label = node.getAttribute('aria-label') || node.getAttribute('title') ||
      (/headings|controls|buttons/.test(group) ? node.labels?.[0]?.textContent || (group !== 'controls' ? node.textContent : '') : '');
    return {
      tag: node.localName, marker, control, variant, size,
      font: style.fontFamily.split(',')[0].trim().replaceAll('"', ''),
      fontSize: style.fontSize, weight: style.fontWeight, lineHeight: style.lineHeight,
      wrap: style.whiteSpace, overflow: style.textOverflow,
      ...(layout && {
        padding: style.padding, radius: style.borderRadius, gap: style.gap, border: style.borderTopWidth,
        background: style.backgroundColor, borderColor: style.borderTopColor, color: style.color, shadow: style.boxShadow,
      }),
      ...(geometry && { height: Math.round(node.getBoundingClientRect().height * 10) / 10 }),
      ...(group === 'controls' && { disabled: node.matches(':disabled,[aria-disabled="true"]'), invalid: node.matches('[aria-invalid="true"]') }),
      ...(group === 'buttons' && { disabled: node.matches(':disabled,[aria-disabled="true"]'), loading: node.getAttribute('aria-busy') === 'true' }),
      sample: label?.trim().replace(/\s+/g, ' ').slice(0, 90) || '',
    };
  };
  const groups = Object.fromEntries(Object.entries(matches).map(([group, selectors]) => {
    const nodes = [...(/navigation|surfaces/.test(group) ? document : main).querySelectorAll(selectors)].filter(visible);
    const signatures = new Map();
    for (const node of nodes) {
      const {sample, ...signature} = describe(node, group);
      const key = JSON.stringify(signature);
      const entry = signatures.get(key) || {...signature, count: 0, sample};
      entry.count++;
      signatures.set(key, entry);
    }
    return [group, {count: nodes.length, shared: nodes.filter(node => node.matches(shared)).length, signatures: [...signatures.values()]}];
  }));
  return { rootFont: getComputedStyle(main).fontFamily, interLoaded: document.fonts.check('16px Inter'), groups };
}
