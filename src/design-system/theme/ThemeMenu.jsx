import { useState } from "react";
import { Palette } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover.jsx";
import { Button } from "../primitives/Button.jsx";
import { Dialog } from "../primitives/Dialog.jsx";
import { ThemeSettings } from "./ThemeSettings.jsx";

// `sheet`: dentro do menu "Mais opções" do celular o botão some junto com o menu fechado,
// então a escolha abre num diálogo, que devolve o foco ao botão do menu.
export function ThemeMenu({ sheet = false }) {
  const [open, setOpen] = useState(false);
  const trigger = <Button variant="secondary" size="icon" className="app-theme-button" aria-label="Alterar aparência" title="Alterar aparência" onClick={sheet ? () => setOpen(true) : undefined}><Palette data-icon="inline-start" aria-hidden="true" /><span className="app-header-action__label">Aparência</span></Button>;
  if (sheet) return <>{trigger}<Dialog open={open} onOpenChange={setOpen} title="Alterar aparência" protectEdits={false}><ThemeSettings /></Dialog></>;
  return <Popover>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent align="end" className="theme-menu"><ThemeSettings /></PopoverContent>
  </Popover>;
}
