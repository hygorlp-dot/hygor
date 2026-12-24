import { expect, test } from "@playwright/test";

// F10: a ordem das camadas de CSS só vale se for a primeira declaração da página.
// Se outra folha declarar camadas antes, a prioridade muda em silêncio.
test("a primeira regra de CSS da página fixa a ordem das camadas", async ({ page }) => {
  await page.goto("/");
  const ordem = await page.evaluate(() => {
    const primeira = document.styleSheets[0]?.cssRules[0];
    return primeira instanceof CSSLayerStatementRule ? [...primeira.nameList] : null;
  });
  expect(ordem).toEqual(["properties", "theme", "tokens", "base", "components", "domains", "themes", "legacy"]);
});
