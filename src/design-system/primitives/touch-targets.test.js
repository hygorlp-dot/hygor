import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = relative => fs.readFileSync(path.resolve(process.cwd(), relative), "utf8");

describe("mobile touch targets", () => {
  it("keeps shared checkbox and switch at the ARCD minimum target on mobile", () => {
    const styles = read("src/design-system/primitives/styles.css");
    expect(styles).toContain("@media (max-width: 767px)");
    const mobileCheckbox = styles.slice(styles.indexOf("@media (max-width: 767px)")).match(/\.arcd-check\s*\{([^}]+)\}/)?.[1];
    expect(mobileCheckbox).toContain("min-height: var(--arcd-touch-target-min)");
    expect(mobileCheckbox).toContain("min-inline-size: var(--arcd-touch-target-min)");
  });

  it("applies the same mobile target to legacy action controls", () => {
    // O CSS global saiu de LegacyApp.jsx em 14/12/2026 para src/features/shell/legacy-global.css.
    const legacy = read("src/LegacyApp.jsx") + "\n" + read("src/features/shell/legacy-global.css");
    expect(legacy).toContain(".arcd-btn{min-height:var(--arcd-touch-target-min)!important}");
    expect(legacy).toContain(".arcd-tab{min-height:var(--arcd-touch-target-min)}");
    expect(legacy).toContain("width:var(--arcd-touch-target-min)!important;height:var(--arcd-touch-target-min)!important;");
  });
});
