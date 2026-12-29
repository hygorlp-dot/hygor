import { useId, useRef, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Button } from "../../components/ui/button.jsx";
import { useScrollEdges } from "../../hooks/useScrollEdges.js";

/** One set of destinations and one tab strip at every width: on a narrow screen it scrolls sideways. */
export function WorkspaceNavigation({ label, active, onChange, items = [], groups = [], tools = [], toolsLabel = "Consultas e configurações", className = "", toolsClassName = "" }) {
  const selectedTool = tools.find(item => item.id === active);
  const destinations = groups.filter(group => group.items.length);
  const faixa = useRef(null);
  useScrollEdges(faixa, [active, items.length + destinations.length]);
  const destinationButton = item => <Button key={item.id} variant="quiet" className="workspace-navigation__tab" aria-label={item.count!=null?`${item.label} ${item.count}`:item.label}
    aria-current={active === item.id ? "page" : undefined} onClick={() => onChange(item.id)}>
    {item.label}{item.count != null && <small className="workspace-navigation__count">{' '}{item.count}</small>}
  </Button>;
  return <div className={`workspace-navigation ${className}`.trim()}>
    <div className="workspace-navigation__desktop">
      <nav ref={faixa} aria-label={label} data-grouped={groups.length>0||undefined}>{groups.length ? destinations.map(group => <div key={group.label} className="workspace-navigation__group" role="group" aria-label={group.label}>
        <span className="workspace-navigation__group-label">{group.label}</span><div>{group.items.map(destinationButton)}</div>
      </div>) : items.map(destinationButton)}</nav>
      {tools.length > 0 && <details className={`workspace-navigation__tools ${toolsClassName}`.trim()} key={active} onKeyDown={event => {
        if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); }
      }}>
        <summary data-disclosure-marker="own" data-active={selectedTool ? true : undefined}><ToolsLabel label={toolsLabel} selected={selectedTool} /><ChevronDown aria-hidden="true" /></summary>
        <nav aria-label={toolsLabel}>{tools.map(item => <Button key={item.id} variant="quiet" aria-current={active === item.id ? "page" : undefined}
          onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); onChange(item.id); }}>{item.label}</Button>)}</nav>
      </details>}
    </div>
  </div>;
}

/** Summary of the less used areas: the full name on wide screens and "Mais" (or the open area) at the end of a narrow strip. */
export function ToolsLabel({ label, selected }) {
  return <><span className="workspace-navigation__short">{selected ? selected.label : "Mais"}</span><span>{selected ? `${label} · ${selected.label}` : label}</span></>;
}

/** Advanced filters stay in the DOM so collapsing never discards their values. */
export function WorkspaceFilters({ children, activeCount = 0, mobileOnly = false, summary, expanded: controlledExpanded, onExpandedChange }) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded=controlledExpanded??localExpanded;
  const setExpanded=value=>{if(onExpandedChange)onExpandedChange(value);else setLocalExpanded(value);};
  const id = useId();
  return <div className="workspace-filters" data-expanded={expanded} data-mobile-only={mobileOnly||undefined}>
    <Button variant="secondary" className="workspace-filters__toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
      <SlidersHorizontal data-icon="inline-start" />Filtros{activeCount > 0 ? ` (${activeCount})` : ""}
    </Button>
    {summary&&<p className="workspace-filters__summary" aria-label="Filtros aplicados">{summary}</p>}
    <div id={id} className="workspace-filters__fields">{children}</div>
  </div>;
}
