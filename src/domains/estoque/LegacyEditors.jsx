// Declarações extraídas literalmente da entrada legada; não importar LegacyApp aqui.
import { Modal, Inp, Sel, Btn, Ic } from "../../legacy/ui.jsx";
import { CATS_MATERIAL } from "../compras/LegacySupport.jsx";


export function ModalMaterial({ form, setForm, onSave, unidades = [], busy = false }) {
  const F = k => v => setForm(f => ({ ...f, [k]: v }));
  return (
    <Modal title={form.id ? "Editar insumo" : "Novo insumo"} onClose={()=>setForm(null)} wide footer={<>
      <Btn v="ghost" onClick={()=>setForm(null)}>Cancelar</Btn>
      <Btn onClick={()=>onSave(form)} loading={busy&&"Salvando…"}><Ic n="check"/> Salvar</Btn>
    </>}>
      <div className="mrc-dialog-fields__row">
        <Inp label="Código automático" value={form.codigo} onChange={()=>{}} disabled/>
        <Inp label="Descrição *" value={form.descricao} onChange={F("descricao")}
             placeholder="Cimento CP-II 50kg" error={form.descricao.trim()?"":form.erros?.descricao}/>
        <Sel label="Unidade *" value={form.unidade} onChange={F("unidade")}
             options={unidades.map(u => ({ v:u.sigla, l:`${u.sigla} - ${u.nome}` }))}/>
        <Sel label="Categoria" value={form.categoria} onChange={F("categoria")}
             options={CATS_MATERIAL.map(c=>({v:c.v,l:c.l}))}/>
        <Inp label="Estoque mínimo" type="number" value={form.estoqueMin} onChange={F("estoqueMin")}
             placeholder="0"/>
        <Inp label="Preço médio (R$)" type="number" value={form.precoMedio} onChange={F("precoMedio")}
             placeholder="0,00"/>
      </div>
    </Modal>
  );
}


export function ModalComposicao({ form, setForm, onSave, materiais, unidades = [], busy = false }) {
  const F = k => v => setForm(f => ({ ...f, [k]: v }));
  const setItem = (i, campo, v) =>
    setForm(f => ({ ...f, itens: f.itens.map((x,k) => k===i ? {...x,[campo]:v} : x) }));
  const addItem = () => setForm(f => ({ ...f, itens:[...f.itens, {materialId:"",coef:""}] }));
  const delItem = (i) => setForm(f => ({ ...f, itens: f.itens.filter((_,k)=>k!==i) }));

  return (
    <Modal title={form.id ? "Editar composição" : "Nova composição"} onClose={()=>setForm(null)} wide footer={<>
      <Btn v="ghost" onClick={()=>setForm(null)}>Cancelar</Btn>
      <Btn onClick={()=>onSave(form)} loading={busy&&"Salvando…"}><Ic n="check"/> Salvar</Btn>
    </>}>
      <div className="mrc-dialog-fields">
        <div className="mrc-dialog-fields__row">
          <Inp label="Código automático" value={form.codigo||""} onChange={()=>{}} disabled/>
          <Inp label="Serviço *" value={form.nome} onChange={F("nome")}
               placeholder="Alvenaria de vedação" error={form.nome.trim()?"":form.erros?.nome}/>
          <Sel label="Unidade *" value={form.unidade} onChange={F("unidade")}
               options={unidades.map(u => ({ v:u.sigla, l:`${u.sigla} - ${u.nome}` }))}/>
        </div>

        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
          Quanto cada insumo é consumido para executar <strong style={{color:"var(--arcd-text-primary)"}}>
          1 {form.unidade || "unidade"}</strong> deste serviço.
        </p>

        {form.itens.map((it, i) => (
          <div key={i} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,
                               borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <div className="mrc-dialog-fields__row">
              <Sel label="Insumo" value={it.materialId} onChange={v=>setItem(i,"materialId",v)}
                   error={it.materialId?"":form.erros?.itens}
                   options={[{v:"",l:"Selecione..."}, ...materiais.map(m=>({v:m.id,l:`${m.descricao} (${m.unidade})`}))]}/>
              <Inp label={`Consumo por 1 ${form.unidade||"un"}`} type="number" value={it.coef}
                   onChange={v=>setItem(i,"coef",v)} placeholder="0,00"
                   error={form.erros?.itens&&!(Number(it.coef)>0)?"Informe o consumo.":""}/>
            </div>
            {form.itens.length > 1 && (
              <Btn v="quiet" size="sm" onClick={()=>delItem(i)} ariaLabel={`Remover insumo ${i+1}`}>Remover insumo</Btn>
            )}
          </div>
        ))}

        <Btn v="ghost" onClick={addItem} full><Ic n="plus"/> Adicionar insumo</Btn>

      </div>
    </Modal>
  );
}
