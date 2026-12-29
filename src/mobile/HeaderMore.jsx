import { contar } from "../design-system/copy.js";
import { RecordMore } from "../design-system/primitives/RecordMore.jsx";
import { ThemeMenu } from "../design-system/theme/ThemeMenu.jsx";

/**
 * "Mais opções" do topo do celular: Chat (o botão é colocado no espaço pelo ChatFlutuante),
 * Aparência e o estado do salvamento por extenso. Com mensagem não lida, o botão mostra o
 * aviso e o nome dele diz quantas são.
 */
export function HeaderMore({ unread = 0, status }) {
  return <RecordMore className={unread ? "app-header-more app-header-more--unread" : "app-header-more"}
    label={unread ? `Mais opções · ${contar(unread, "mensagem não lida", "mensagens não lidas")}` : "Mais opções"}>
    <div className="app-header-chat-slot" data-chat-launcher-slot />
    <ThemeMenu sheet />
    <p>{status}</p>
  </RecordMore>;
}
