import {Button} from '../../../components/ui/button.jsx';
import {contar} from '../../../design-system/copy.js';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {fmt} from '../../../legacy/format.js';

const quantityLabel=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
const quantityOf=(quantity,unit)=>`${quantityLabel.format(quantity)} ${unit}`;

export default function WorkPurchaseNegotiation({groups,workName,supplierName,selected,onSelect,onOpen,onPrepare}){
 return <FormSection title="Negociação entre obras"
  description="Compare solicitações recentes do mesmo insumo. Cada obra confirma sua cotação e recebe seus próprios pedidos.">
  <div className="flex flex-col gap-2">
   {groups.map(group=>{
    const chosen=group.suppliers.find(supplier=>supplier.id===selected[group.id])||(group.suppliers.length===1?group.suppliers[0]:null);
    const label=`${group.name} · ${quantityOf(group.quantity,group.unit)} · ${contar(group.workCount,'obra','obras')}`;
    return <article key={group.id} id={`purchase-record-negotiation-${group.id}`} tabIndex={-1}>
     <TaskDisclosure summary={label} defaultOpen={groups.length===1}>
      <div className="flex flex-col gap-3">
       {group.suppliers.length>1&&<Select label={`Fornecedor para comparar · ${group.name}`} value={chosen?.id||''}
        placeholder="Selecione o fornecedor" onChange={event=>onSelect(group.id,event.target.value)}
        options={group.suppliers.map(supplier=>({value:supplier.id,label:supplierName(supplier.id)}))}/>}
       {chosen&&<p><strong>{supplierName(chosen.id)} · {fmt(chosen.totalCents/100)}</strong> para este insumo nas obras abaixo. Confira a alçada pelo total de cada cotação.</p>}
       {!group.suppliers.length&&<p>Para comparar valores, confira uma proposta completa do mesmo fornecedor em cada solicitação abaixo.</p>}
       <ul className="flex flex-col gap-3">
        {group.rows.map(row=>{
         const offer=chosen&&row.offers.get(chosen.id);
         return <li key={row.id} className="flex flex-col gap-1">
          <p><strong>{workName(row.request.obraId)}</strong> · {row.request.numero||'Solicitação'} · {quantityOf(row.quantity,group.unit)}</p>
          {offer&&<p>Custo do insumo {fmt(offer.amountCents/100)} · Total da cotação {fmt(offer.quoteCents/100)}.
           {offer.needsReview?' Encaminhe a cotação ao Administrador para revisar a alçada.':''}</p>}
          {row.needsQuoteReview&&<p>Confira a quantidade, a unidade e os vínculos da cotação na solicitação.</p>}
          <div className="flex flex-wrap gap-2">
           {row.quote&&<Button variant="outline" onClick={()=>onOpen(row,group,'quote')}>Abrir cotação · {row.quote.numero||row.request.numero}</Button>}
           {!row.quote&&!row.needsQuoteReview&&<Button variant="outline" onClick={()=>onPrepare(row)}>Preparar cotação · {row.request.numero}</Button>}
           <Button variant="ghost" onClick={()=>onOpen(row,group,'request')}>Ver solicitação · {row.request.numero}</Button>
          </div>
         </li>;
        })}
       </ul>
      </div>
     </TaskDisclosure>
    </article>;
   })}
  </div>
 </FormSection>;
}
