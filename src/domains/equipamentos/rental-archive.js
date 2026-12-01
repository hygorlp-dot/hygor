// A origem histórica continua disponível ao DRE; apenas a operação é filtrada.
export function rentalOperationalView(data) {
  const ids = new Set(data.rentalArchivedIds || []);
  if (!ids.size) return data;
  return {
    ...data,
    locacoesEquip: (data.locacoesEquip || []).filter(row => !ids.has(row.id)),
    rentalChargeItems: (data.rentalChargeItems || []).filter(row => !ids.has(row.rentalId)),
    rentalInvoices: (data.rentalInvoices || []).filter(row => !ids.has(row.rentalId)),
    rentalInvoiceReceipts: (data.rentalInvoiceReceipts || []).filter(row => !ids.has(row.rentalId)),
    equipmentUnavailability: (data.equipmentUnavailability || []).filter(row => !ids.has(row.rentalId)),
  };
}
