import { CircleAlert, Inbox } from "lucide-react";
import { cn } from "../lib/cn.js";
import { Spinner } from "../primitives/Spinner.jsx";
import "./styles.css";

// Vazio, carregando e erro se distinguem por texto, ícone e tratamento visual,
// não só pela cor: o erro usa o tom de perigo e o anúncio role="alert".
function State({ title, description, action, loading = false, error=false, headingLevel=2 }) {
  const Heading=headingLevel===3?'h3':'h2';
  const Icon=error?CircleAlert:Inbox;
  return <section className={cn("arcd-feedback-state",error&&"arcd-feedback-state--error")} data-state={loading?"loading":error?"error":"empty"} role={loading ? "status" : error?'alert':undefined} aria-busy={loading||undefined}>
    {loading?<Spinner />:<Icon className="arcd-feedback-state__icon" aria-hidden="true" focusable="false"/>}
    {title && <Heading className="arcd-feedback-state__title">{title}</Heading>}
    {description && <p className="arcd-feedback-state__description">{description}</p>}
    {action}
  </section>;
}
export function EmptyState(props) { return <State {...props} />; }
export function ErrorState(props) { return <State {...props} error />; }
export {LoadingState} from './LoadingState.jsx';
