import { contar } from "../../design-system/copy.js";
import {useMemo} from 'react';
import {previewBankImport,validBankDate} from '../../domains/conciliacao/import-preview.js';
import {fmtDateFull} from '../../legacy/format.js';
import FinancialPreview from './FinancialPreview.jsx';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
const money=value=>Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const bankDate=value=>validBankDate(value)
  ? <time className="inline-block whitespace-nowrap" dateTime={value}>{fmtDateFull(value)}</time>
  : 'Data inválida';

export default function BankImportPreview({data,prepared,onCancel,onConfirm,pending}) {
  const plan=useMemo(()=>previewBankImport(data,prepared),[data,prepared]);
  const account=(data.contasBancarias||[]).find(item=>item.id===prepared.statement.contaBancariaId);
  const error=prepared.error||plan.error;
  const rows=[
    ...plan.rows.map(({transaction,line,duplicate})=>({
      id:transaction.id,
      cells:[line,bankDate(transaction.data),transaction.descricao,money(transaction.valor),
        error?'Importação bloqueada':duplicate?'Já existente ou repetida no arquivo — será ignorada':'Novo movimento bancário'],
    })),
    ...(prepared.invalid||[]).map((row,index)=>({id:`invalid-${index}`,cells:[row.linha||index+1,bankDate(row.data),row.descricao||'Sem descrição',String(row.valor),'Inválida — corrija o arquivo']})),
  ];
  const {arquivo,dataInicio,dataFim}=prepared.statement;
  const period=validBankDate(dataInicio)&&validBankDate(dataFim)
    ? <>{bankDate(dataInicio)} a {bankDate(dataFim)}</>
    : 'Período não informado';
  return <FinancialPreview description={<>{arquivo} · Conta: {account?.nome||'Sem conta atribuída'} · {period}</>}
    columns={['Linha','Data','Descrição','Valor','Resultado']} rows={rows} error={error} pending={pending} disabled={!plan.imported&&!prepared.retryError}
    onCancel={onCancel} onConfirm={onConfirm} confirmLabel={prepared.retryError?"Tentar novamente":`Importar ${contar(plan.imported,"novo movimento","novos movimentos")}`}>
    {prepared.retryError&&<Alert variant="warning"><AlertDescription>{prepared.retryError}</AlertDescription></Alert>}
    {!error&&<p>{contar(plan.imported,"novo","novos")} · {contar(plan.duplicates,"duplicado","duplicados")}. O servidor verifica duplicidades e pode conciliar correspondências exatas. Confira o resultado. Movimentos utilizados ficam protegidos contra reversão da importação.</p>}
  </FinancialPreview>;
}
