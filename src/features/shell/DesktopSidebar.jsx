import {menuTabFor} from '../../navigation/erp-navigation.js';
import { useLayoutEffect, useRef } from "react";
import { contar } from "../../design-system/copy.js";
import { SidebarResize } from "../../design-system/patterns/SidebarResize.jsx";
import { ROLES, TAB_META } from "../../domains/administracao/LegacySettings.jsx";
import { BrandMark } from "./BrandMark.jsx";
import { C } from "../../legacy/palette.js";
import { Btn, Ic } from "../../legacy/ui.jsx";

/**
 * Rola só a lista do menu até deixar o item atual à vista. Não usa
 * scrollIntoView, que também rolaria a página. Com obra aberta, "Obras" e a
 * obra em "Obras ativas" ficam marcados: vale o último, o mais específico.
 * Subindo, mostra também o cabeçalho do grupo acima do item, quando cabe.
 * Sem item atual, nada muda.
 * @param {HTMLElement|null} lista
 */
export function revelarItemAtual(lista) {
  const item = lista ? [...lista.querySelectorAll('[aria-current="page"]')].at(-1) : null;
  if (!lista || !item) return;
  const caixa = lista.getBoundingClientRect(), alvo = item.getBoundingClientRect();
  const cabecalho = item.closest(".nav-body")?.previousElementSibling;
  const topoCabecalho = cabecalho?.getBoundingClientRect().top;
  const topo = topoCabecalho != null && alvo.bottom - topoCabecalho <= caixa.bottom - caixa.top ? topoCabecalho : alvo.top;
  if (topo < caixa.top) lista.scrollTop -= caixa.top - topo;
  else if (alvo.bottom > caixa.bottom) lista.scrollTop += alvo.bottom - caixa.bottom;
}

export function DesktopSidebar({
  SIDEBAR_W, sidebarResizing, sidebarCompacta, setSidebarCompacta, setBuscaAberta,
  visibleGroups, gruposAbertos, groupBadge, activeGroup, setGruposAbertos, toggleGrupo,
  tab, tabBadge, irPara, obrasMenuEngenharia, obraAberta, currentUser, trocarDeUsuario,
  sairDoSistema, sidebarWidth, setSidebarWidth, setSidebarResizing,
}) {
  // Ao trocar de tela (clique, busca, endereço ou voltar do navegador), ao
  // compactar/expandir o menu ou ao reabrir o grupo da tela atual, o item atual
  // fica à vista. Abrir ou fechar outro grupo não mexe na rolagem: o grupo
  // recém-aberto continua onde a pessoa o abriu.
  const lista = useRef(null);
  const grupoAtualAberto = !!(activeGroup?.id && gruposAbertos[activeGroup.id]);
  useLayoutEffect(() => { revelarItemAtual(lista.current); }, [tab, obraAberta, sidebarCompacta, grupoAtualAberto]);
  return (
    <aside id="menu-lateral" className="no-print arcd-sidebar" data-resizing={sidebarResizing || undefined} style={{
      position:"fixed", top:0, left:0, bottom:0, width:SIDEBAR_W, zIndex:90,
      background:"var(--arcd-surface-page)", borderRight:`var(--arcd-border-width) solid var(--arcd-border-default)`,
      display:"flex", flexDirection:"column",
      boxShadow:"none",
      transition:sidebarResizing ? "none" : "width .18s ease",
    }}>
      {/* Marca */}
      <div style={{
        minHeight:64, padding:sidebarCompacta ? "var(--arcd-space-3) var(--arcd-space-2)" : "var(--arcd-space-3) var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-4)",
        borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`, display:"flex", alignItems:"center",
        justifyContent:"space-between", gap:"var(--arcd-space-2)",
      }}>
        {sidebarCompacta
          ? <div style={{ width:30, height:30, borderRadius:"var(--arcd-box-radius)", display:"grid", placeItems:"center", background:C.yellowDim }}>
              <Ic n="building" s={17} color={C.yellowD}/>
            </div>
          : <BrandMark dark signature={false}/>}
        <button
          onClick={()=>setSidebarCompacta(v=>!v)}
          title={sidebarCompacta ? "Expandir menu" : "Minimizar menu"}
          aria-label={sidebarCompacta ? "Expandir menu lateral" : "Minimizar menu lateral"}
          style={{
            width:30, height:30, flexShrink:0, borderRadius:"var(--arcd-box-radius)", cursor:"pointer",
            border:`var(--arcd-border-width) solid var(--arcd-border-default)`, background:"var(--arcd-surface-card)", color:"var(--arcd-text-secondary)",
            display:"grid", placeItems:"center", fontSize:"var(--arcd-type-control)", lineHeight:1,
          }}
        >{sidebarCompacta ? "›" : "‹"}</button>
      </div>

      {/* Busca global: atalho visível para o Ctrl/Cmd+K. */}
      <div style={{ padding:"var(--arcd-space-2) var(--arcd-space-2) var(--arcd-space-1)" }}>
        <button onClick={()=>setBuscaAberta(true)} style={{
          display:"flex", alignItems:"center", justifyContent:sidebarCompacta ? "center" : "flex-start", gap:"var(--arcd-space-2)", width:"100%",
          background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)",
          padding:sidebarCompacta ? "var(--arcd-space-2)" : "var(--arcd-space-2) var(--arcd-space-2)", cursor:"pointer", color:"var(--arcd-text-secondary)" }}
          title={sidebarCompacta ? "Buscar (Ctrl + K)" : undefined}
          aria-label={sidebarCompacta?"Buscar no sistema":undefined}>
          <Ic n="search" s={14} color={C.muted}/>
          {!sidebarCompacta && <span style={{ fontSize:"var(--arcd-type-label)", flex:1, textAlign:"left", whiteSpace:"nowrap" }}>Buscar no sistema</span>}
          {!sidebarCompacta && <span aria-hidden="true" style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, whiteSpace:"nowrap", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-radius-control)", padding:"1px var(--arcd-space-1)" }}>{/Mac/.test(navigator.platform)?"⌘K":"Ctrl K"}</span>}
        </button>
      </div>
      {/* Navegação: grupos colapsáveis. Clique no cabeçalho abre/fecha;
          o grupo da aba atual já começa aberto. O trilho na cor do grupo
          dá o senso de nível - filho pende do pai. */}
      <nav ref={lista} aria-label="Menu principal" style={{ flex:1, overflowY:"auto", padding:"var(--arcd-space-2) var(--arcd-space-2)" }}>
        {visibleGroups.map(group => {
          const aberto = !!gruposAbertos[group.id];
          const badge = groupBadge[group.id];
          const contémAtiva = activeGroup?.id===group.id;

          if (sidebarCompacta) return (
            <button
              key={group.id}
              title={group.label}
              aria-label={`Abrir grupo ${group.label}`}
              aria-current={contémAtiva ? "page" : undefined}
              onClick={() => {
                setGruposAbertos(prev => ({ ...prev, [group.id]: true }));
                setSidebarCompacta(false);
              }}
              style={{
                width:"100%", height:42, marginBottom:"var(--arcd-space-1)", borderRadius:"var(--arcd-box-radius)", cursor:"pointer",
                border:contémAtiva ? `var(--arcd-border-width) solid ${group.color}55` : "var(--arcd-border-width) solid transparent",
                background:contémAtiva ? `${group.color}18` : "transparent",
                color:contémAtiva ? group.color : "var(--arcd-text-secondary)",
                display:"grid", placeItems:"center", position:"relative",
              }}
            >
              <Ic n={group.icon} s={17}/>
              {badge && (
                <span role="img" aria-label="Há pendências neste grupo" style={{ position:"absolute", top:7, right:8, width:6, height:6, borderRadius:"var(--arcd-radius-pill)", background:group.color }}/>
              )}
            </button>
          );

          // Cores do grupo viram variáveis CSS - é o que permite :hover.
          const vars = {
            "--gc":      group.color,
            "--gc-hov":  `${group.color}0F`,
            "--gc-act":  `${group.color}18`,
            "--gc-rail": aberto ? `${group.color}44` : "transparent",
          };

          return (
            <div key={group.id} style={{ marginBottom:"var(--arcd-space-half)", ...vars }}>
              {/* Cabeçalho clicável. Um grupo fechado que contém a aba
                  atual mostra um ponto na sua cor - você não perde de
                  vista onde está, mesmo com o grupo recolhido. */}
              <button
                className="nav-grp-hd"
                title={group.description}
                data-open={aberto || contémAtiva}
                onClick={() => toggleGrupo(group.id)}
                aria-expanded={aberto}
              >
                <Ic n={group.icon} s={13}/>
                <span>{group.label}</span>
                {badge && <span className="nav-dot" role="img" aria-label="Há pendências neste grupo" title="Há pendências neste grupo" style={{ marginLeft:"auto" }}/>}
                {!badge && !aberto && contémAtiva &&
                  <span style={{ marginLeft:"auto", width:5, height:5, borderRadius:"var(--arcd-radius-pill)",
                                 background:"var(--gc)" }}/>}
                <span className="nav-chev" style={{ marginLeft:(badge||(!aberto&&contémAtiva)) ? "var(--arcd-space-2)" : "auto" }}>›</span>
              </button>

              {/* Corpo - só monta quando aberto */}
              {aberto && (
                <div className="nav-body">
                  {group.tabs.map(tabId => {
                    const meta = TAB_META[tabId];
                    const ativo = menuTabFor(tab,group.tabs) === tabId;
                    const temPend = tabBadge?.[tabId];
                    return (
                      <button
                        key={tabId}
                        className="nav-item"
                        data-active={ativo}
                        onClick={() => irPara(tabId)}
                        aria-current={ativo ? "page" : undefined}
                      >
                        <Ic n={meta.icon} s={13}/>
                        <span>{meta.label}</span>
                        {temPend && (typeof temPend==="number"
                          ? <span className="nav-pending-count" role="img" aria-label={contar(temPend,"pendência","pendências")} data-count={temPend>99?"99+":temPend}/>
                          : <span className="nav-dot" role="img" aria-label="Há pendências nesta tela" title="Há pendências nesta tela"/>)}
                      </button>
                    );
                  })}
                  {group.id==="eng_grp" && obrasMenuEngenharia.length>0 && (<>
                    <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.6,margin:"var(--arcd-space-2) var(--arcd-space-2) var(--arcd-space-half)"}}>Obras ativas</p>
                    {obrasMenuEngenharia.map(obra => (
                      <button
                        key={obra.id}
                        className="nav-item"
                        data-active={tab==="obras"&&obraAberta===obra.id}
                        onClick={() => irPara("obras", obra.id)}
                        aria-current={(tab==="obras"&&obraAberta===obra.id) ? "page" : undefined}
                        title={obra.name}
                      >
                        <Ic n="building" s={13}/>
                        <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{obra.name}</span>
                      </button>
                    ))}
                  </>)}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Usuário + sair */}
      <div style={{ padding:sidebarCompacta ? "var(--arcd-space-2) var(--arcd-space-2)" : "var(--arcd-space-2) var(--arcd-space-3)", borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`, background:"var(--arcd-surface-card)" }}>
        {sidebarCompacta ? (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"var(--arcd-space-2)" }}>
            <div title={`${currentUser?.nome} · ${ROLES.find(r=>r.v===currentUser?.role)?.l || "Usuário"}`} style={{
              width:30, height:30, borderRadius:"var(--arcd-radius-pill)", display:"grid", placeItems:"center",
              background:`${ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow}22`,
              color:ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow,
              fontSize:"var(--arcd-type-body)", fontWeight:600,
            }}>{(currentUser?.nome || "U").trim().charAt(0).toUpperCase()}</div>
            <button onClick={sairDoSistema} title="Sair do sistema" aria-label="Sair do sistema" style={{
              width:30, height:28, background:"transparent", border:0, color:"var(--arcd-text-secondary)",
              fontSize:"var(--arcd-type-control)", cursor:"pointer", lineHeight:1,
            }}><Ic n="logout" s={14}/></button>
          </div>
        ) : (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:"var(--arcd-space-1)" }}>
          <div style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)", minWidth:0 }}>
            <div style={{
              width:7, height:7, borderRadius:"var(--arcd-radius-pill)", flexShrink:0,
              background: ROLES.find(r=>r.v===currentUser?.role)?.color || C.yellow,
            }}/>
            <div style={{ minWidth:0 }}>
              <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:600, color:"var(--arcd-text-primary)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {currentUser?.nome}
              </p>
              <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>
                {ROLES.find(r=>r.v===currentUser?.role)?.l}
              </p>
            </div>
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-half)",flexShrink:0}}>
            <Btn v="secondary" iconOnly onClick={trocarDeUsuario} title="Trocar usuário (tablet compartilhado)" ariaLabel="Trocar usuário"><Ic n="users"/></Btn>
            <Btn v="secondary" iconOnly onClick={sairDoSistema} title="Sair do sistema" ariaLabel="Sair do sistema"><Ic n="logout"/></Btn>
          </div>
        </div>
        )}
      </div>
      {!sidebarCompacta && <SidebarResize width={sidebarWidth} onChange={setSidebarWidth} onResizing={setSidebarResizing}/>}
    </aside>
  );
}
