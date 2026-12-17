import { useEffect } from "react";
import { DEFAULT_THEME, enabledThemeIds } from "../src/design-system/themes/themeRegistry.js";
import { DEFAULT_DENSITY, densityOptions } from "../src/design-system/theme/themeValidation.js";
import "../src/index.css";
import "../src/design-system/themes/marcell-clean.css";
import "../src/design-system/themes/marcell-pilot.css";
import "../src/design-system/themes/marcell-workspaces.css";

function ThemeCanvas({ Story, theme, density }) {
  useEffect(() => {
    const previousTheme = document.documentElement.dataset.theme;
    const previousDensity = document.documentElement.dataset.density;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
    return () => {
      document.documentElement.dataset.theme = previousTheme;
      document.documentElement.dataset.density = previousDensity;
    };
  }, [theme, density]);

  return <div className="min-h-screen bg-[var(--arcd-surface-page)] p-6 text-[var(--arcd-text-primary)]"><Story /></div>;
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
