import './scope-note.css';

/** Explain a view's actual scope without changing the shared work selector. */
/** @param {{title:import("react").ReactNode,children?:import("react").ReactNode,id?:string}} props */
export function ScopeNote({title,children,id}){
 return <p className="mrc-scope-note" role="note" id={id}><strong>{title}: </strong>{children}</p>;
}
