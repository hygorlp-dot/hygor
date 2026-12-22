import { contar } from "../../design-system/copy.js";
import {useMemo} from 'react';
import {previewBankImport,statementTotals,validBankDate} from '../../domains/conciliacao/import-preview.js';
import {fmtDateFull} from '../../legacy/format.js';
import FinancialPreview from './FinancialPreview.jsx';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
const money=value=>Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const bankDate=value=>validBankDate(value)
  ? <time className="inline-block whitespace-nowrap" dateTime={value}>{fmtDateFull(value)}</time>
  : 'Data inválida';

function StatementTotals({totals,balance,duplicates}) {
  const items=[
    ['Entradas',totals.creditCents,contar(totals.creditCount,'movimento','movimentos')],
    ['Saídas',totals.debitCents,contar(totals.debitCount,'movimento','movimentos')],
    ['Entradas menos saídas',totals.netCents,duplicates?`Inclui ${contar(duplicates,'duplicado','duplicados')}`:'Arquivo inteiro'],
    ...(Number.isFinite(balance?.finalCents)?[['Saldo final no arquivo',balance.finalCents,validBankDate(balance.data)?<>Em {bankDate(balance.data)}</>:'Último saldo do extrato']]:[]),
  ];
  return <dl className="mrc-kpi-strip mrc-kpi-strip--summary mrc-kpi-strip--dialog" aria-label="Totais do arquivo">{items.map(([label,cents,detail])=>
    <div className="mrc-kpi-strip__item" key={label}><dt className="mrc-kpi__label">{label}</dt><dd className="mrc-kpi__value">{money(cents/100)}</dd><dd className="mrc-kpi__detail">{detail}</dd></div>)}</dl>;
}

export default function BankImportPreview({data,prepared,onCancel,onConfirm,pending}) {
  const plan=useMemo(()=>previewBankImport(data,prepared),[data,prepared]);
  const account=(data.contasBancarias||[]).find(item=>item.id===prepared.statement.contaBancariaId);
  const error=prepared.error||plan.error;
  const rows=[
    ...plan.rows.map(({transaction,line,duplicate,similar})=>({
      id:transaction.id,
      cells:[line,bankDate(transaction.data),transaction.descricao,money(transaction.valor),
        error?'Importação bloqueada':duplicate?'Já existente ou repetida no arquivo — será ignorada':similar?'Novo — já existe movimento com a mesma data e valor':'Novo movimento bancário'],
    })),
    ...(prepared.invalid||[]).map((row,index)=>({id:`invalid-${index}`,cells:[row.linha||index+1,bankDate(row.data),row.descricao||'Sem descrição',row.valorOriginal??String(row.valor),'Inválida — corrija o arquivo']})),
    ...(prepared.ignored||[]).map(row=>({id:`ignored-${row.linha}`,cells:[row.linha,validBankDate(row.data)?bankDate(row.data):'Sem data',row.descricao||'Sem descrição',row.valorOriginal,'Linha de saldo ou total — não será importada']})),
  ];
  const {balance}=prepared;
  const {arquivo,dataInicio,dataFim}=prepared.statement;
  const period=validBankDate(dataInicio)&&validBankDate(dataFim)
    ? <>{bankDate(dataInicio)} a {bankDate(dataFim)}</>
    : 'Período não informado';
  return <FinancialPreview description={<>{arquivo} · Conta: {account?.nome||'Sem conta atribuída'} · {period}</>}
    columns={['Linha','Data','Descrição','Valor','Resultado']} rows={rows} error={error} pending={pending} disabled={!plan.imported&&!prepared.retryError}
    onCancel={onCancel} onConfirm={onConfirm} confirmLabel={prepared.retryError?"Tentar novamente":`Importar ${contar(plan.imported,"novo movimento","novos movimentos")}`}>
    {prepared.retryError&&<Alert variant="warning"><AlertDescription>{prepared.retryError}</AlertDescription></Alert>}
    {!error&&<StatementTotals totals={statementTotals(prepared.transactions)} balance={balance} duplicates={plan.duplicates}/>}
    {!error&&balance?.matches===false&&<Alert variant="warning"><AlertDescription>Os valores não acompanham a coluna de saldo do arquivo na linha {balance.line}. Pode haver entrada e saída trocadas, valor faltando ou movimentos fora de ordem no arquivo.</AlertDescription></Alert>}
    {!error&&prepared.unreadable>0&&<Alert variant="warning"><AlertDescription>{contar(prepared.unreadable,'movimento do arquivo não pôde ser lido e não será importado','movimentos do arquivo não puderam ser lidos e não serão importados')}. Os totais não incluem o que ficou de fora.</AlertDescription></Alert>}
    {!error&&<p>{balance?.matches&&`Os valores acompanham a coluna de saldo do arquivo${balance.complete?'':', exceto o movimento mais antigo, que não tem saldo anterior para comparar'}. `}Compare as entradas e as saídas com o extrato do banco antes de importar.</p>}
    {!error&&plan.similar>0&&<Alert variant="warning"><AlertDescription>{contar(plan.similar,"movimento tem","movimentos têm")} a mesma data e o mesmo valor de outro já registrado. Se este período já foi importado em outro formato, cancele a prévia para não duplicar.</AlertDescription></Alert>}
    {!error&&<p>{contar(plan.imported,"novo","novos")} · {contar(plan.duplicates,"duplicado","duplicados")}. O servidor verifica duplicidades e pode conciliar correspondências exatas. Confira o resultado. Movimentos utilizados ficam protegidos contra reversão da importação.</p>}
  </FinancialPreview>;
}
