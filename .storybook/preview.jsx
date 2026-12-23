import { ThemeProvider } from "../src/design-system/theme/ThemeProvider.jsx";
import { DEFAULT_THEME, enabledThemeIds } from "../src/design-system/themes/themeRegistry.js";
import { DEFAULT_DENSITY, densityOptions } from "../src/design-system/theme/themeValidation.js";
// Mesma lista e mesma ordem de CSS de src/index.js: sem isso o catálogo não
// mostra o que o ERP mostra (noite.css, vidro-erp.css, box-contract.css etc.).
import "../src/index.css";
import "../src/design-system/themes/marcell-clean.css";
import "../src/design-system/themes/marcell-pilot.css";
import "../src/design-system/themes/marcell-workspaces.css";
import "../src/design-system/themes/operating-contract.css";
import "../src/design-system/patterns/kpi-strip.css";
import "../src/design-system/themes/noite.css";
import "../src/design-system/themes/vidro-erp.css";
import "../src/design-system/themes/box-contract.css";
import "../src/design-system/themes/plataforma.css";
import "../src/design-system/themes/module-standard.css";
import "../src/design-system/themes/material.css";
import "../src/design-system/data/styles.css";
import "../src/design-system/patterns/submenus.css";

// O tema e a densidade da barra passam pelo mesmo ThemeProvider do app, que
// grava os tokens no <html>; como chegam por override, não viram preferência.
// Fundo e fonte do quadro vêm dos tokens, não do estilo do Storybook, e o quadro
// é o mesmo contêiner do ERP (.arcd-main com área de trabalho), para cada componente
// receber as regras que recebe dentro do app (submenus, alvos de toque, densidade).
function ThemeCanvas({ Story, theme, density }) {
  return (
    <ThemeProvider themeOverride={theme} densityOverride={density}>
      <div className="arcd-main" data-workspace="catalogo" style={{ minHeight: "100vh", padding: "1.5rem", background: "var(--arcd-surface-page)", color: "var(--arcd-text-primary)", fontFamily: "var(--arcd-font-sans)" }}><Story /></div>
    </ThemeProvider>
  );
}

export const globalTypes = {
  theme: {
    description: "Tema MARCELL",
    defaultValue: DEFAULT_THEME,
    toolbar: { items: enabledThemeIds },
  },
  density: {
    description: "Densidade MARCELL",
    defaultValue: DEFAULT_DENSITY,
    toolbar: { items: densityOptions },
  },
};

export const decorators = [(Story, context) => <ThemeCanvas Story={Story} theme={context.globals.theme} density={context.globals.density} />];

export const parameters = {
  controls: { expanded: true },
  layout: "padded",
};
