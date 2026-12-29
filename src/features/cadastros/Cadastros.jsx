import { useMemo, useRef, useState } from "react";
import { Input as StandardInput } from "../../components/ui/input.jsx";
import { Btn, CampoCNPJ, Ic, Inp, Modal, Sel } from "../../legacy/ui.jsx";
import { fmt, maiusculoOrcamento, proximoCodigoArcd, uid } from "../../legacy/format.js";
import { chaveDaTentativa, tentativasAnteriores } from "../../lib/tentativa.js";
import { contar } from "../../design-system/copy.js";
import { confirmar } from "../../design-system/confirmacao.js";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { PageHeader } from "../../design-system/patterns/PageHeader.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { SelectControl } from "../../design-system/primitives/Select.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { ModalFornecedor, comandoFornecedor } from "../../domains/compras/LegacySupport.jsx";
import { ModalComposicao, ModalMaterial } from "../../domains/estoque/LegacyEditors.jsx";
import { DEFAULT_WORK_EXPENSE_CATEGORIES as OUTRAS_CATEGORIAS, workExpenseCategories as categoriasDesp } from "../../domains/dre/work-expense-categories.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";

const normal = valor => String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const soDigitos = valor => String(valor || "").replace(/\D/g, "");
// Procura em vários campos, sem acento; número digitado com ou sem pontuação acha CNPJ e telefone.
function filtra(lista, campos, busca) {
  const termo = normal(busca.trim()), numero = /^[\d\s./()+-]+$/.test(termo) ? soDigitos(termo) : "";
  return lista.filter(item => campos.some(campo => normal(item[campo]).includes(termo)
    || (numero.length > 2 && soDigitos(item[campo]).includes(numero))));
}

function CadastroLinha({ titulo, sub, onEdit, onDel }) {
  return <div className="flex items-center gap-[var(--arcd-space-1)] rounded-[var(--arcd-box-radius)] border border-[var(--arcd-border-default)] bg-[var(--arcd-surface-card)]">
    <RecordAction layout="row" aria-label={`Editar ${titulo}`} onClick={onEdit}>
      <span className="brk arcd-heading-card">{titulo}</span>
      {sub && <span className="brk arcd-body-muted">{sub}</span>}
    </RecordAction>
    {onDel && <div className="shrink-0 pe-[var(--arcd-space-2)]">
      <RecordMore label={`Mais ações de ${titulo}`}>
        <Btn size="sm" v="destructive" onClick={onDel}>Excluir cadastro</Btn>
      </RecordMore>
    </div>}
  </div>;
}

function CompositionItemsTable({ items, onChange, invalid = false }) {
  // Último item removido, para desfazer enquanto a composição ainda não foi salva.
  const [removido, setRemovido] = useState(null);
  const columns = [
    ["fonte", "Fonte", "22ch"],
    ["codigo", "Código", "22ch"],
    ["descricao", "Descrição", "38ch"],
    ["unidade", "Unidade", "16ch"],
  ];
  const numbers = [
    ["coeficiente", "Coeficiente"],
    ["precoUnit", "Preço unitário"],
  ];

  function changeItem(id, field, value) {
    onChange(current => current.map(item => item.id === id ? { ...item, [field]: value } : item));
  }

  return <>{removido && <div role="status" className="flex flex-wrap items-center gap-[var(--arcd-space-2)]"><span className="arcd-body-muted">{removido.item.descricao || "Item"} saiu da composição.</span>
    <Btn size="sm" v="secondary" onClick={() => { onChange(current => [...current.slice(0, removido.index), removido.item, ...current.slice(removido.index)]); setRemovido(null); }}>Desfazer</Btn></div>}
  <div className="arcd-data-table arcd-data-table--scroll arcd-data-table--editing focus-visible:outline-2 focus-visible:outline-[var(--arcd-focus-ring)]"
    role="region" tabIndex={0} aria-label="Insumos e composições auxiliares">
    <table className="arcd-data-table__table">
      <thead><tr>
        <th scope="col">Tipo</th>
        {columns.map(([field, label]) => <th key={field} scope="col">{label}</th>)}
        {numbers.map(([field, label]) => <th key={field} scope="col" style={{ textAlign: "end" }}>{label}</th>)}
        <th scope="col" style={{ textAlign: "end" }}>Total</th>
        <th scope="col"><span className="sr-only">Ações</span></th>
      </tr></thead>
      <tbody>{items.map((item, index) => {
        const row = index + 1;
        return <tr key={item.id}>
          <td style={{ minWidth: "23ch" }}>
            <SelectControl aria-label={`Tipo do item ${row}`} value={item.tipoItem || "INSUMO"}
              onChange={event => changeItem(item.id, "tipoItem", event.target.value)}>
              <option value="INSUMO">Insumo</option>
              <option value="COMPOSICAO">Composição</option>
            </SelectControl>
          </td>
          {columns.map(([field, label, minWidth]) => <td key={field} style={{ minWidth }}>
            <StandardInput aria-label={`${label} do item ${row}`} value={item[field] || ""}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          {numbers.map(([field, label]) => <td key={field} style={{ minWidth: "16ch" }}>
            <StandardInput type="number" step="any" className="text-end tabular-nums"
              aria-label={`${label} do item ${row}`} value={item[field]}
              aria-invalid={invalid && field === "coeficiente" && !(Number(item.coeficiente) > 0) || undefined}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          <td className="whitespace-nowrap tabular-nums" style={{ textAlign: "end" }}>
            {fmt(Number(item.coeficiente || 0) * Number(item.precoUnit || 0))}
          </td>
          <td><Btn v="destructive" size="sm" iconOnly ariaLabel={`Remover item ${row}`}
            onClick={() => { setRemovido({ item, index }); onChange(current => current.filter(value => value.id !== item.id)); }}>
            <Ic n="trash" />
          </Btn></td>
        </tr>;
      })}</tbody>
    </table>
  </div></>;
}

export function Cadastros({ data, update, showToast, onTab, currentUser, dispatchCommand }) {
  const { navigate } = useWorkflow();
  // Usuários moram na Central do administrador; o atalho abre direto essa área.
  const abrirAtalho = tab => tab === "admin_central" && navigate ? navigate(tab, {}, { action: "open-users" }) : onTab?.(tab);
  const { cols, formGrid } = useBreakpoint();
  const [sec,   setSec]   = useWorkspaceState("cad", "secao", "menu");
  const [busca, setBusca] = useWorkspaceState("cad", "busca", "");

  const [uniModal,  setUniModal]  = useState(null);
  const [matModal,  setMatModal]  = useState(null);
  const [fornModal, setFornModal] = useState(null);
  const [tercModal, setTercModal] = useState(null);
  const [compModal, setCompModal] = useState(null);
  const [compEmpresaModal, setCompEmpresaModal] = useState(null);
  const [catModal,  setCatModal]  = useState(null);

  const unidades  = data.unidades || [];
  const materiais = useMemo(() => (data.materiais||[]).filter(m => m.ativo !== false), [data.materiais]);
  const fornec    = useMemo(() => (data.fornecedores||[]).filter(f => f.ativo !== false), [data.fornecedores]);
  const compsEmpresa = data.composicoesEmpresa || [];

  // Uma gravação por vez: o segundo clique não envia o mesmo cadastro de novo.
  const gravando = useRef(false);
  // O id do cadastro novo nasce ao abrir a janela: salvar de novo depois de uma resposta perdida reenvia o mesmo id e a mesma chave.
  const tentativa = useRef(null);
  const [salvando, setSalvando] = useState(false);
  const umaVez = gravar => async form => {
    if (gravando.current) return;
    gravando.current = true; setSalvando(true);
    try { return await gravar(form); }
    catch (error) { showToast(error?.message || "O cadastro não foi confirmado pelo servidor. Tente de novo.", "error"); }
    finally { gravando.current = false; setSalvando(false); }
  };
  // O erro fica no próprio formulário, ao lado do campo; mudar o campo limpa o aviso.
  const comErro = (setForm, erros) => setForm(form => ({ ...form, erros }));
  const mudar = (setForm, campo) => valor => setForm(form => ({ ...form, [campo]: valor, erros: undefined }));

  const persistirCadastro=async(next,mensagem,aoConfirmar)=>{
    const result=await update(next);
    if(!result?.ok){
      showToast(result?.reason||"O cadastro não foi confirmado pelo servidor. Os dados informados continuam na tela para nova tentativa.","error");
      return false;
    }
    aoConfirmar?.();
    showToast(mensagem);
    return true;
  };

  //  Unidade
  const salvarUnidade = async (f) => {
    const sigla = f.sigla.trim().toLowerCase();
    if (!sigla) { comErro(setUniModal, { sigla: "Informe a sigla." }); return; }

    // Sigla duplicada é exatamente o que este cadastro existe para evitar.
    const jaExiste = unidades.some(u => u.sigla.toLowerCase() === sigla && u.id !== f.id);
    if (jaExiste) { comErro(setUniModal, { sigla: `A sigla "${sigla}" já existe.` }); return; }

    const u = { id: f.id || uid(), sigla, nome: f.nome.trim() };
    await persistirCadastro({ ...data, unidades: f.id
      ? unidades.map(x => x.id === f.id ? u : x)
      : [...unidades, u] },f.id ? "Unidade atualizada e salva." : "Unidade criada e salva.",()=>setUniModal(null));
  };

  // Item em uso não sai: quem o usa ficaria órfão. `uso` devolve o motivo do bloqueio
  // e roda de novo na hora de gravar, porque os dados podem mudar durante a pergunta.
  const excluir = async ({ uso = () => "", pergunta, aplicar, mensagem }) => {
    let bloqueio = uso(data);
    if (!bloqueio) {
      if (!await confirmar({ tone: "danger", confirmLabel: "Excluir", ...pergunta })) return;
      await umaVez(async () => {
        const result = await update(atual => { bloqueio = uso(atual); return bloqueio ? atual : { ...atual, ...aplicar(atual) }; });
        if (!bloqueio) showToast(...(result?.ok ? [mensagem] : [result?.reason || "A exclusão não foi confirmada pelo servidor. Tente de novo.", "error"]));
      })();
    }
    if (bloqueio) showToast(bloqueio, "error");
  };

  const excluirUnidade = u => excluir({
    uso: atual => {
      const emUso = [...(atual.materiais||[]), ...(atual.composicoes||[])].filter(x => x.unidade === u.sigla).map(x => x.descricao || x.nome || x.codigo);
      const nomes = emUso.filter(Boolean).slice(0, 3).join(", ");
      return emUso.length ? `"${u.sigla}" está em uso por ${contar(emUso.length,"item","itens")}${nomes ? `: ${nomes}${emUso.length > 3 ? " e outros" : ""}` : ""}. Troque a unidade antes.` : "";
    },
    pergunta: { title: `Excluir a unidade ${u.sigla}?`, description: "Ela deixa de aparecer na escolha de unidades." },
    aplicar: atual => ({ unidades: (atual.unidades||[]).filter(x => x.id !== u.id) }),
    mensagem: "Unidade removida e alteração salva.",
  });

  //  Categoria do DRE
  const salvarCategoria = async (f) => {
    const nome = (f.l || "").trim();
    if (!nome) { comErro(setCatModal, { l: "Dê um nome à categoria." }); return; }
    const atuais = categoriasDesp(data);
    // Chave: mantem a existente ou cria um slug estavel a partir do nome.
    const v = f.v || nome.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 20) || uid();
    const jaExiste = atuais.some(c => c.v === v && c.v !== f.v);
    if (jaExiste) { comErro(setCatModal, { l: "Já existe uma categoria com esse nome." }); return; }
    // Parte das padrao se o operador ainda nao tinha lista propria.
    const base = (data.categoriasDesp || []).length ? data.categoriasDesp : OUTRAS_CATEGORIAS;
    const nova = f.v
      ? base.map(c => c.v === f.v ? { ...c, l: nome } : c)
      : [...base, { v, l: nome }];
    await persistirCadastro({ ...data, categoriasDesp: nova },f.v ? "Categoria atualizada e salva." : "Categoria criada e salva.",()=>setCatModal(null));
  };

  const usoCategoria = (atual, c) => [...(atual.outrasDesp || []), ...(atual.despesasEmpresa || [])].filter(d => d.categoria === c.v).length;
  // "Outros" é a rede de segurança das despesas: a linha dela não oferece exclusão.
  const excluirCategoria = c => excluir({
    uso: atual => {
      const emUso = usoCategoria(atual, c);
      return emUso ? `"${c.l}" está em uso por ${contar(emUso,"lançamento","lançamentos")}. Reclassifique antes.` : "";
    },
    pergunta: { title: `Excluir a categoria ${c.l}?`, description: "Ela deixa de aparecer ao lançar despesas." },
    aplicar: atual => ({ categoriasDesp: ((atual.categoriasDesp || []).length ? atual.categoriasDesp : OUTRAS_CATEGORIAS).filter(x => x.v !== c.v) }),
    mensagem: "Categoria removida e alteração salva.",
  });

  //  Material
  const salvarMaterial = async (f) => {
    if (!f.descricao.trim()) { comErro(setMatModal, { descricao: "Descreva o insumo." }); return; }
    const p = {
      id: f.id || f.rascunhoId, codigo: f.id?f.codigo:proximoCodigoArcd(data), descricao: f.descricao.trim(),
      unidade: f.unidade || "un", categoria: f.categoria || "outros",
      estoqueMin: Number(f.estoqueMin||0), precoMedio: Number(f.precoMedio||0), ativo: true,
    };
    if(!dispatchCommand){await persistirCadastro({ ...data, materiais: (data.materiais||[]).some(m=>m.id===p.id)?data.materiais.map(m=>m.id===p.id?p:m):[...(data.materiais||[]),p]},f.id?"Insumo atualizado e salvo.":"Insumo cadastrado e salvo.",()=>setMatModal(null));return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.materiais||[]).find(m=>m.id===p.id);return {type:OPERATIONAL_COMMAND.MATERIAL_SAVED,idempotencyKey:chaveDaTentativa(tentativa,`insumo-${p.id}`,f),expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{material:p,...(f.id?{}:tentativasAnteriores(tentativa))}};});
    if(!result?.ok){showToast(result?.reason||"O insumo não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setMatModal(null);showToast(f.id?"Insumo atualizado e confirmado pelo servidor.":"Insumo cadastrado e confirmado pelo servidor.");
  };

  //  Fornecedor
  const salvarForn = async (f) => {
    if (!f.nome.trim()) { showToast("Informe o nome.", "error"); return; }
    const comando = comandoFornecedor(tentativa, f, currentUser), p = comando(data).payload.supplier;
    if(!dispatchCommand){await persistirCadastro({ ...data, fornecedores:(data.fornecedores||[]).some(x=>x.id===p.id)?data.fornecedores.map(x=>x.id===p.id?p:x):[...(data.fornecedores||[]),p]},f.id?"Fornecedor atualizado e salvo.":"Fornecedor cadastrado e salvo.",()=>setFornModal(null));return;}
    const result=await dispatchCommand(comando);
    if(!result?.ok){showToast(result?.reason||"O fornecedor não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setFornModal(null);showToast(f.id?"Fornecedor atualizado e confirmado pelo servidor.":"Fornecedor cadastrado e confirmado pelo servidor.");
  };

  //  Terceirizado
  const salvarTerc = async (f) => {
    if (!f.nome.trim()) { comErro(setTercModal, { nome: "Informe o nome." }); return; }
    const p = {
      ...(data.terceirizados||[]).find(t => t.id === f.id) || {},
      id: f.id || uid(),
      nome: f.nome.trim(),
      servico: f.servico || "",
      cnpj: f.cnpj || "",
      telefone: f.telefone || "",
      obraId: f.obraId || "",
      active: true,
    };
    await persistirCadastro({ ...data, terceirizados: f.id
      ? (data.terceirizados||[]).map(t => t.id === f.id ? p : t)
      : [...(data.terceirizados||[]), p] },f.id ? "Terceirizado atualizado e salvo." : "Terceirizado cadastrado e salvo.",()=>setTercModal(null));
  };

  //  Composição
  const salvarComposicao = async (f) => {
    if (!f.nome.trim()) { comErro(setCompModal, { nome: "Dê um nome ao serviço." }); return; }
    const itens = (f.itens||[]).filter(i => i.materialId && Number(i.coef) > 0)
      .map(i => ({ materialId: i.materialId, coef: Number(i.coef) }));
    if (!itens.length) {
      if ((f.itens||[]).length) comErro(setCompModal, { itens: "Escolha ao menos um insumo." });
      else showToast("Adicione ao menos um insumo.", "error");
      return;
    }
    const p = { id: f.id || uid(), codigo:f.id?(f.codigo||proximoCodigoArcd(data)):proximoCodigoArcd(data), nome: f.nome.trim(), unidade: f.unidade || "m2", itens };
    await persistirCadastro({ ...data, composicoes: f.id
      ? (data.composicoes||[]).map(c => c.id === f.id ? p : c)
      : [...(data.composicoes||[]), p] },"Composição salva.",()=>setCompModal(null));
  };

  // Composições próprias usadas pelo orçamento. Podem nascer de uma cópia
  // SINAPI/ORSE e ficam separadas das composições de baixa de estoque.
  const salvarComposicaoEmpresa = async (f) => {
    const codigo = maiusculoOrcamento(f.codigo||proximoCodigoArcd(data)).trim();
    const descricao = maiusculoOrcamento(f.descricao).trim();
    const unidade = maiusculoOrcamento(f.unidade || "UN").trim();
    if (!descricao || !String(f.unidade || "").trim()) {
      comErro(setCompEmpresaModal, { descricao: descricao ? "" : "Informe a descrição.", unidade: String(f.unidade || "").trim() ? "" : "Informe a unidade." });
      return;
    }
    if (compsEmpresa.some(c => maiusculoOrcamento(c.codigo).trim() === codigo && c.id !== f.id)) {
      comErro(setCompEmpresaModal, { codigo: `O código ${codigo} já pertence a outra composição da empresa.` }); return;
    }
    const itens = (f.itens || []).filter(i => i.codigo || i.descricao).map(i => ({
      ...i, id:i.id || uid(), fonte:maiusculoOrcamento(i.fonte || "SINAPI"),
      tipoItem:i.tipoItem === "COMPOSICAO" ? "COMPOSICAO" : "INSUMO",
      codigo:maiusculoOrcamento(i.codigo).trim(), descricao:maiusculoOrcamento(i.descricao).trim(),
      unidade:maiusculoOrcamento(i.unidade || "UN").trim(), coeficiente:Number(i.coeficiente || 0),
      precoUnit:Number(i.precoUnit || 0), dataBase:i.dataBase || "", uf:i.uf || "",
    }));
    if (!itens.length || itens.some(i => !(i.coeficiente > 0))) {
      comErro(setCompEmpresaModal, { itens: "Adicione ao menos um insumo, com coeficiente maior que zero em todos." }); return;
    }
    const antiga = compsEmpresa.find(c => c.id === f.id);
    const p = {...f,id:f.id || uid(),codigo,descricao,unidade,
      origemFonte:maiusculoOrcamento(f.origemFonte || "PRÓPRIA"),
      origemCodigo:maiusculoOrcamento(f.origemCodigo || ""),itens};
    delete p.erros;
    const custo = itens.reduce((s,i) => s + i.coeficiente * i.precoUnit, 0);
    const codigoAntigo = maiusculoOrcamento(antiga?.codigo || "").trim();
    const favoritos = (data.baseFavoritos || []).filter(item => {
      if (maiusculoOrcamento(item.fonte) !== "PRÓPRIA") return true;
      const cod = maiusculoOrcamento(item.codigo).trim();
      return cod !== codigo && (!codigoAntigo || cod !== codigoAntigo);
    });
    favoritos.push({fonte:"PRÓPRIA",codigo,descricao,unidade,precoUnit:custo,
      composicao:JSON.stringify(itens),externa:true});
    await persistirCadastro({...data,composicoesEmpresa:f.id ? compsEmpresa.map(c => c.id === f.id ? p : c) : [...compsEmpresa,p],
      baseFavoritos:favoritos},
    f.id ? "Composição da empresa atualizada e salva." : "Composição adicionada e salva.",
    ()=>setCompEmpresaModal(null));
  };

  const excluirComposicaoEmpresa = comp => {
    const codigo = maiusculoOrcamento(comp.codigo).trim();
    return excluir({
      pergunta: { title: `Retirar a composição ${comp.codigo}?`, description: `${comp.descricao}\n\nEla sai do cadastro da empresa. Os orçamentos já emitidos são preservados.`, confirmLabel: "Retirar" },
      aplicar: atual => ({ composicoesEmpresa: (atual.composicoesEmpresa || []).filter(c => c.id !== comp.id),
        baseFavoritos: (atual.baseFavoritos || []).filter(item => !(maiusculoOrcamento(item.fonte) === "PRÓPRIA" && maiusculoOrcamento(item.codigo).trim() === codigo)) }),
      mensagem: "Composição retirada e alteração salva. Os orçamentos existentes foram mantidos.",
    });
  };

  // Listas simples: mesma busca, mesmo vazio e mesma paginação nas quatro.
  const LISTAS = {
    unidades: { itens: unidades, campos: ["sigla", "nome"], novo: "Nova unidade", nomes: "unidades",
      abrir: () => setUniModal({id:"",sigla:"",nome:""}),
      linha: u => ({ titulo: u.sigla, sub: u.nome, onEdit: () => setUniModal(u), onDel: () => excluirUnidade(u) }) },
    materiais: { itens: materiais, campos: ["descricao", "codigo"], novo: "Novo insumo", nomes: "insumos",
      abrir: () => setMatModal({id:"",rascunhoId:uid(),codigo:proximoCodigoArcd(data),descricao:"",unidade:unidades[0]?.sigla||"un",categoria:"estrutural",estoqueMin:"",precoMedio:""}),
      linha: m => ({ titulo: m.descricao, sub: `${m.codigo ? m.codigo+" · " : ""}${m.unidade} · mín. ${m.estoqueMin||0}${Number(m.precoMedio)>0 ? " · "+fmt(m.precoMedio) : ""}`,
        onEdit: () => setMatModal({...m, estoqueMin:String(m.estoqueMin), precoMedio:String(m.precoMedio)}) }) },
    fornecedores: { itens: fornec, campos: ["nome", "nomeFantasia", "razaoSocial", "cnpj", "contato", "telefone"], novo: "Novo fornecedor", nomes: "fornecedores",
      abrir: () => setFornModal({id:"",rascunhoId:uid(),nome:"",nomeFantasia:"",razaoSocial:"",cnpj:"",contato:"",telefone:"",email:"",categorias:[],atividadeCnae:"",situacaoCadastral:"",dataAbertura:"",cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",obs:""}),
      linha: f => ({ titulo: f.nome, sub: [f.cnpj,f.contato,f.telefone].filter(Boolean).join(" · ") || "sem contato", onEdit: () => setFornModal(f) }) },
    terceirizados: { itens: data.terceirizados||[], campos: ["nome", "servico", "cnpj", "telefone"], novo: "Novo terceirizado", nomes: "terceirizados",
      abrir: () => setTercModal({id:"",nome:"",servico:"",cnpj:"",telefone:"",obraId:""}),
      linha: t => ({ titulo: t.nome, sub: [t.servico, t.cnpj, (data.obras||[]).find(o=>o.id===t.obraId)?.name].filter(Boolean).join(" · ") || "sem detalhes", onEdit: () => setTercModal(t) }) },
  };
  const lista = LISTAS[sec];
  const achados = lista ? filtra(lista.itens, lista.campos, busca) : [];
  const pagina = useRecordPage("cad", achados, busca.trim(), sec, 30);
  const botaoNovo = lista && <Btn onClick={lista.abrir}><Ic n="plus"/> {lista.novo}</Btn>;

  // No menu, a pesquisa procura nas quatro listas de uma vez.
  const geral = sec === "menu" && busca.trim() ? Object.entries(LISTAS).map(([id, l]) => [id, l, filtra(l.itens, l.campos, busca)]).filter(([, , itens]) => itens.length) : null;
  const semResultado = <EmptyState title="Nenhum resultado para esta pesquisa" action={<Btn v="secondary" onClick={()=>setBusca("")}>Limpar pesquisa</Btn>}/>;
  const grade = {display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"};

  const Voltar = () => (
    <Btn v="quiet" size="sm" style={{alignSelf:"flex-start"}} onClick={()=>{setSec("menu");setBusca("");}}>← Cadastros</Btn>
  );

  const conta = (n, um, varios) => n ? contar(n, um, varios) : "Nenhum cadastro";
  const Card = ({ id, titulo, qtd, sub, atalho, destino }) => (
    <button
      type="button"
      aria-label={`${titulo}: ${qtd}. ${atalho ? `Abrir em ${destino}` : "Abrir cadastro"}`}
      onClick={() => atalho ? abrirAtalho(atalho) : setSec(id)}
      style={{
        background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)",
        padding:"var(--arcd-space-3) var(--arcd-space-3)", cursor:"pointer", textAlign:"left", width:"100%",
      }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
        <div style={{minWidth:0}}>
          <p className="arcd-heading-card">{titulo}</p>
          <p className="arcd-body-muted">{sub}</p>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p className="arcd-heading-card tabular-nums whitespace-nowrap">{qtd}</p>
          <p aria-hidden="true" className="arcd-body-muted">{atalho ? `Abrir em ${destino} →` : "Abrir →"}</p>
        </div>
      </div>
    </button>
  );

  return (
    <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <PageHeader className="workspace-header" title="Cadastros" description="Tabelas de referência que alimentam orçamento, estoque, compras e folha."
        primaryAction={sec === "categorias" ? <Btn onClick={()=>setCatModal({ v:"", l:"" })}><Ic n="plus"/> Nova categoria</Btn> : lista?.itens.length ? botaoNovo : undefined}/>

      {/*  MENU  */}
      {sec === "menu" && <Inp label="Pesquisar unidades, insumos, fornecedores e terceirizados" value={busca} onChange={setBusca}/>}
      {geral && (geral.length ? geral.map(([id, l, itens]) => <section key={id} className="grid gap-2">
        <h2 className="arcd-heading-card">Em {l.nomes}</h2>
        {itens.slice(0,5).map(item => <CadastroLinha key={item.id} {...l.linha(item)} onDel={undefined}/>)}
        {itens.length > 5 && <Btn v="secondary" onClick={()=>setSec(id)}>Ver os {itens.length} {l.nomes}</Btn>}
      </section>) : semResultado)}
      {sec === "menu" && !geral && (<>
        <h2 className="arcd-heading-card">Cadastros desta tela</h2>
        <div style={grade}>
          <Card id="unidades" titulo="Unidades de medida"
                qtd={conta(unidades.length,"unidade","unidades")}
                sub="Sc, m, kg... a base de tudo que se mede"/>
          <Card id="materiais" titulo="Insumos"
                qtd={conta(materiais.length,"insumo","insumos")}
                sub="Cimento, tijolo, aço e demais itens do orçamento"/>
          <Card id="fornecedores" titulo="Fornecedores"
                qtd={conta(fornec.length,"fornecedor","fornecedores")}
                sub="Quem vende para a empresa, em cotações e pedidos"/>
          <Card id="terceirizados" titulo="Terceirizados"
                qtd={conta((data.terceirizados||[]).length,"terceirizado","terceirizados")}
                sub="Empreiteiras e equipes contratadas"/>
          <Card id="composicoes" titulo="Composições"
                qtd={conta((data.composicoes||[]).length + compsEmpresa.length,"composição","composições")}
                sub="Composições da empresa e de baixa automática do estoque"/>
          <Card id="fases" titulo="Fases do quadro"
                qtd={conta((data.fases||[]).length,"fase","fases")}
                sub="As colunas do quadro de obras"/>
          <Card id="categorias" titulo="Categorias do DRE"
                qtd={conta(categoriasDesp(data).length,"categoria","categorias")}
                sub="Como as despesas se agrupam no resultado"/>
        </div>
        {["obras","equipe","admin_central"].some(tab=>podeAcessarAba(currentUser,tab))&&<h2 className="arcd-heading-card">Em outras telas</h2>}
        <div style={grade}>
          {podeAcessarAba(currentUser,"obras")&&<Card titulo="Obras" qtd={conta((data.obras||[]).length,"obra","obras")}
                sub="Contratos e quadro" atalho="obras" destino="Obras"/>}
          {podeAcessarAba(currentUser,"equipe")&&<Card titulo="Equipes" qtd={conta((data.employees||[]).filter(e=>e.active!==false).length,"funcionário","funcionários")}
                sub="Equipe ativa" atalho="equipe" destino="Equipes"/>}
          {podeAcessarAba(currentUser,"admin_central")&&<Card titulo="Usuários" qtd={conta((data.usuarios||[]).length,"usuário","usuários")}
                sub="Acesso e papéis" atalho="admin_central" destino="Central do administrador"/>}
        </div>
      </>)}

      {/*  UNIDADES, INSUMOS, FORNECEDORES E TERCEIRIZADOS  */}
      {lista && (<>
        <Voltar/>
        {sec === "unidades" && <p className="arcd-body-muted">Escolha da lista para somar certo no estoque e no orçamento.</p>}
        {lista.itens.length === 0 ? <EmptyState title={`Ainda não há ${lista.nomes}`} action={botaoNovo}/> : <>
          {sec !== "unidades" && <p className="arcd-body-muted">Para corrigir, toque no nome. Não há exclusão: compras, estoque e obras antigas dependem destes registros.</p>}
          <Inp label={`Pesquisar ${lista.nomes}`} value={busca} onChange={setBusca}/>
          {!achados.length && semResultado}
          {pagina.pageCount > 1 && <RecordListPagination pagination={pagina} label={lista.nomes}/>}
          {pagina.rows.map(item => <CadastroLinha key={item.id} {...lista.linha(item)}/>)}
        </>}
      </>)}

      {/*  COMPOSIÇÕES  */}
      {sec === "composicoes" && (<>
        <Voltar/>
        <p className="arcd-body-muted">
            Copie uma composição SINAPI ou ORSE e altere os insumos: ela ganha código próprio, e a referência oficial não muda.
          </p>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginTop:"var(--arcd-space-half)"}}>
          <div><h2 className="arcd-heading-card">Composições da empresa para orçamento</h2></div>
          <Btn size="sm" v="secondary" onClick={()=>onTab("orc")}>Pesquisar e copiar do SINAPI ou ORSE →</Btn>
        </div>
        {compsEmpresa.map(c => {
          const custo=(c.itens||[]).reduce((s,i)=>s+Number(i.coeficiente||0)*Number(i.precoUnit||0),0);
          const origem=c.origemCodigo?`Origem ${c.origemFonte} ${c.origemCodigo}${c.origemDataBase?` · ${c.origemDataBase}`:""}${c.origemUf?` · ${c.origemUf}`:""}`:"Criação própria";
          return <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.descricao}`}
            sub={`${origem} · ${c.unidade} · ${contar((c.itens||[]).length,"item","itens")} · ${fmt(custo)}`}
            onEdit={()=>setCompEmpresaModal({...c,itens:(c.itens||[]).map(i=>({...i,coeficiente:String(i.coeficiente),precoUnit:String(i.precoUnit)}))})}
            onDel={()=>excluirComposicaoEmpresa(c)}/>;
        })}
        {!compsEmpresa.length&&<EmptyState headingLevel={3} title="Nenhuma composição da empresa" description="Copie uma composição do SINAPI ou do ORSE pelo botão acima."/>}

        <div style={{borderTop:`var(--arcd-border-width) solid var(--arcd-border-default)`,paddingTop:"var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
          <h2 className="arcd-heading-card">Composições de estoque (baixa automática)</h2>
          <p className="arcd-body-muted">Quanto cada serviço executado consome dos materiais cadastrados no estoque.</p>
        </div>
        <Btn onClick={()=>setCompModal({id:"",codigo:proximoCodigoArcd(data),nome:"",unidade:"m2",itens:[{materialId:"",coef:""}]})} v="secondary" style={{alignSelf:"flex-start"}}>
          <Ic n="plus"/> Nova composição de estoque
        </Btn>
        {(data.composicoes||[]).map(c => (
          <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.nome}`}
                 sub={`por 1 ${c.unidade} · ${contar(c.itens.length,"insumo","insumos")}`}
                 onEdit={()=>setCompModal({...c, itens: c.itens.map(i=>({...i,coef:String(i.coef)}))})}/>
        ))}
      </>)}

      {/*  FASES  */}
      {sec === "fases" && (<>
        <Voltar/>
        <p className="arcd-body-muted">
          As colunas do quadro de obras. Para mudar nome, cor ou ordem, abra o quadro.
        </p>
        {[...(data.fases||[])].sort((a,b)=>a.ordem-b.ordem).map(f => (
          <div key={f.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                                  padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            <span style={{width:11,height:11,borderRadius:"var(--arcd-radius-control)",background:f.cor,flexShrink:0}}/>
            <p className="arcd-heading-card min-w-0 flex-1">{f.nome}</p>
            <span className="arcd-body-muted shrink-0">
              {contar((data.obras||[]).filter(o=>o.faseId===f.id).length,"obra","obras")}
            </span>
          </div>
        ))}
        <Btn v="secondary" onClick={()=>onTab("obras")} full>Abrir o quadro de obras →</Btn>
      </>)}

      {/*  CATEGORIAS DO DRE  */}
      {sec === "categorias" && (<>
        <Voltar/>
        <p className="arcd-body-muted">
            Como as despesas se agrupam no DRE. Crie as suas (ex.: <strong>Combustível</strong>,
            <strong> EPI</strong>, <strong>Ferramentas</strong>).
            Categoria em uso não pode ser apagada: reclassifique antes.
          </p>
        {categoriasDesp(data).map(c => {
          const emUso = usoCategoria(data, c);
          return <CadastroLinha key={c.v} titulo={c.l} sub={emUso > 0 ? contar(emUso,"lançamento","lançamentos") : ""}
            onEdit={()=>setCatModal({ v:c.v, l:c.l })} onDel={c.v !== "outros" ? ()=>excluirCategoria(c) : undefined}/>;
        })}
      </>)}

      {/*  MODAIS  */}
      {catModal && (
        <Modal title={catModal.v ? "Editar categoria" : "Nova categoria"} onClose={()=>setCatModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome da categoria *" value={catModal.l}
                 onChange={mudar(setCatModal,"l")} error={catModal.erros?.l} placeholder="Ex.: Combustível"/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setCatModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>umaVez(salvarCategoria)(catModal)} loading={salvando&&"Salvando…"} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {uniModal && (
        <Modal title={uniModal.id ? "Editar unidade" : "Nova unidade"} onClose={()=>setUniModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
              <Inp label="Sigla *" value={uniModal.sigla}
                   onChange={mudar(setUniModal,"sigla")} error={uniModal.erros?.sigla} placeholder="sc"/>
              <Inp label="Nome" value={uniModal.nome}
                   onChange={v=>setUniModal(f=>({...f,nome:v}))} placeholder="Saco"/>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setUniModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>umaVez(salvarUnidade)(uniModal)} loading={salvando&&"Salvando…"} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {matModal && <ModalMaterial form={matModal} setForm={setMatModal} onSave={umaVez(salvarMaterial)}
                                  busy={salvando} unidades={unidades}/>}
      {fornModal && <ModalFornecedor form={fornModal} setForm={setFornModal} onSave={umaVez(salvarForn)}/>}
      {compEmpresaModal && <Modal title="Editar composição da empresa" onClose={() => setCompEmpresaModal(null)} wide
        footer={<>
          <Btn v="secondary" onClick={() => setCompEmpresaModal(null)}>Cancelar</Btn>
          <Btn onClick={() => umaVez(salvarComposicaoEmpresa)(compEmpresaModal)} loading={salvando&&"Salvando…"}>Salvar no cadastro</Btn>
        </>}>
        <div className="grid min-w-0 gap-[var(--arcd-space-3)]">
          {compEmpresaModal.origemCodigo && <div className="arcd-data-table p-[var(--arcd-space-2)]">
            <p className="arcd-body-muted">Origem preservada</p>
            <p className="brk arcd-heading-card">{compEmpresaModal.origemFonte} {compEmpresaModal.origemCodigo}{compEmpresaModal.origemDataBase ? ` · ${compEmpresaModal.origemDataBase}` : ""}{compEmpresaModal.origemUf ? ` · ${compEmpresaModal.origemUf}` : ""}</p>
          </div>}
          <div style={{ display: "grid", gridTemplateColumns: formGrid(3), gap: "var(--arcd-space-2)" }}>
            <Inp label="Código automático" value={compEmpresaModal.codigo} onChange={() => {}} disabled error={compEmpresaModal.erros?.codigo} />
            <Inp label="Unidade *" value={compEmpresaModal.unidade} onChange={mudar(setCompEmpresaModal, "unidade")} error={compEmpresaModal.erros?.unidade} />
            <div className="arcd-data-table p-[var(--arcd-space-2)]">
              <p className="arcd-body-muted">Custo unitário</p>
              <p className="arcd-heading-card tabular-nums">
                {fmt((compEmpresaModal.itens || []).reduce((total, item) => total + Number(item.coeficiente || 0) * Number(item.precoUnit || 0), 0))}
              </p>
            </div>
          </div>
          <Inp label="Descrição *" value={compEmpresaModal.descricao} onChange={mudar(setCompEmpresaModal, "descricao")} error={compEmpresaModal.erros?.descricao} />
          <div className="flex flex-wrap items-center justify-between gap-[var(--arcd-space-2)]">
            <h3 className="arcd-heading-card">Insumos e composições auxiliares</h3>
            <Btn size="sm" v="secondary" onClick={() => setCompEmpresaModal(form => ({ ...form, itens: [
              ...(form.itens || []),
              { id: uid(), fonte: "SINAPI", tipoItem: "INSUMO", codigo: "", descricao: "", unidade: "UN", coeficiente: "1", precoUnit: "0", dataBase: "", uf: "" },
            ] }))}><Ic n="plus" /> Adicionar item manual</Btn>
          </div>
          <CompositionItemsTable items={compEmpresaModal.itens || []} invalid={Boolean(compEmpresaModal.erros?.itens)}
            onChange={change => setCompEmpresaModal(form => ({ ...form, erros: undefined, itens: change(form.itens || []) }))} />
          {compEmpresaModal.erros?.itens && <p role="alert" style={{ color: "var(--arcd-danger-text)" }}>{compEmpresaModal.erros.itens}</p>}
        </div>
      </Modal>}
      {compModal && <ModalComposicao form={compModal} setForm={setCompModal} onSave={umaVez(salvarComposicao)}
                                     busy={salvando} materiais={materiais} unidades={unidades}/>}

      {tercModal && (
        <Modal title={tercModal.id ? "Editar terceirizado" : "Novo terceirizado"}
               onClose={()=>setTercModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome *" value={tercModal.nome}
                 onChange={mudar(setTercModal,"nome")} error={tercModal.erros?.nome} placeholder="Equipe Gesso Silva"/>
            <Inp label="Serviço" value={tercModal.servico}
                 onChange={v=>setTercModal(f=>({...f,servico:v}))} placeholder="Gesso, pintura..."/>
            <CampoCNPJ label="CNPJ (busca) / CPF" value={tercModal.cnpj}
                 onChange={v=>setTercModal(f=>({...f,cnpj:v}))}
                 onEncontrado={d=>setTercModal(f=>({
                   ...f,
                   nome: f.nome || d.nome,
                   telefone: f.telefone || d.telefone,
                   email: f.email || d.email,
                   cep: f.cep || d.cep,
                   endereco: f.endereco || [d.logradouro, d.numero].filter(Boolean).join(", "),
                   cidade: f.cidade || d.cidade,
                   ufEnd: f.ufEnd || d.uf,
                 }))}/>
            <Inp label="Telefone" value={tercModal.telefone}
                 onChange={v=>setTercModal(f=>({...f,telefone:v}))}/>
            <div style={{gridColumn:"1/-1"}}>
              <Sel label="Obra" value={tercModal.obraId}
                   onChange={v=>setTercModal(f=>({...f,obraId:v}))}
                   options={[{v:"",l:"- sem obra fixa -"},
                             ...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
            </div>
            <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setTercModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>umaVez(salvarTerc)(tercModal)} loading={salvando&&"Salvando…"} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
