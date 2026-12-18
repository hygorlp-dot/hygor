import {afterEach, describe, expect, it, vi} from 'vitest';
import {createProcurementLiveSync} from './procurement-live-sync.js';

const banco = () => {
  const upsert = vi.fn(async () => ({error: null}));
  return {upsert, db: {from: vi.fn(() => ({upsert}))}};
};
const dados = {solicitacoesCompra: [{id: 'sol-1', obraId: 'obra-nova', itens: []}]};

describe('cópia relacional das solicitações de compra', () => {
  afterEach(() => { delete process.env.PURCHASE_REQUESTS_LIVE_SYNC; });

  it('fica desligada por padrão e não toca em purchase_requests', async () => {
    const {db, upsert} = banco();
    await createProcurementLiveSync(db).sincronizarSolicitacaoCompraAoVivo({companyId: 'arcd', requestId: 'sol-1', mergedData: dados, actor: {id: 'u'}});
    expect(db.from).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('volta a copiar com PURCHASE_REQUESTS_LIVE_SYNC=1', async () => {
    process.env.PURCHASE_REQUESTS_LIVE_SYNC = '1';
    const {db, upsert} = banco();
    await createProcurementLiveSync(db).sincronizarSolicitacaoCompraAoVivo({companyId: 'arcd', requestId: 'sol-1', mergedData: dados, actor: {id: 'u'}});
    expect(db.from).toHaveBeenCalledWith('purchase_requests');
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
