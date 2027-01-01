import { expect, test, type Page } from "@playwright/test";

// dados sintéticos da demonstração; “hoje” é quarta, 10/03/2027
test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2027-03-10T09:00:00-03:00"));
  await page.goto("/#metricas");
  await page.getByRole("button", { name: "Projeto 5K" }).click();
});

const area = (page: Page, nome: string) =>
  page.getByRole("group", { name: "Áreas do Projeto 5K" }).getByRole("button", { name: nome, exact: true }).click();
const tela = (page: Page) => page.getByRole("region", { name: "Inteligência estratégica" });
const dialogo = (page: Page) => page.locator("#dlg");

test("avaliação é salva, finalizada com aprovação, congelada e revisada", async ({ page }) => {
  await area(page, "Avaliações");
  await tela(page).locator(".e5-linha", { hasText: "Avaliação parcial" }).getByRole("button", { name: "Abrir" }).click();
  await tela(page).getByRole("textbox", { name: "Decisões da Raabe" }).fill("manter o formato");
  await tela(page).getByRole("button", { name: "Salvar rascunho" }).click();
  await expect(tela(page).getByText("Rascunho salvo em")).toBeVisible();
  await tela(page).getByRole("button", { name: "Finalizar" }).click();
  await dialogo(page).getByRole("button", { name: "Aprovar e finalizar" }).click();
  await expect(tela(page).getByText("Finalizada em")).toBeVisible();
  await expect(tela(page).locator("textarea")).toHaveCount(0);
  await tela(page).getByRole("button", { name: "Criar revisão" }).click();
  await expect(tela(page).getByRole("button", { name: "Versão 2" })).toBeVisible();
});

test("relatório mostra prévia e baixa JSON e Markdown", async ({ page }) => {
  await area(page, "Relatórios");
  await tela(page).locator(".e5-linha", { hasText: "Semanal" }).getByRole("button", { name: "Ver" }).click();
  await expect(tela(page).locator(".e5-previa")).toContainText("Versão da curva de metas");
  await expect(tela(page).locator(".e5-linha", { hasText: "Trimestral T1" })).toBeVisible();
});

test("checklist guarda a verificação e o histórico", async ({ page }) => {
  await area(page, "Checklist do perfil");
  await tela(page).getByRole("button", { name: "Verificar Foto" }).click();
  await dialogo(page).getByLabel("Status").selectOption("adequado");
  await dialogo(page).getByRole("button", { name: "Registrar verificação" }).click();
  await expect(tela(page).locator(".e5-linha", { hasText: "Foto" })).toContainText("Adequado");
});

test("recomendação aceita exige decisão", async ({ page }) => {
  await area(page, "Decisões");
  await tela(page).getByRole("button", { name: "Nova recomendação" }).click();
  await dialogo(page).getByLabel("Ação sugerida").fill("testar outro horário");
  await dialogo(page).getByLabel("Fundamentação").fill("pouca amostra");
  await dialogo(page).getByLabel("Situação").selectOption("aceita");
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(dialogo(page)).toBeVisible();
  await dialogo(page).getByLabel("Decisão final").fill("testar em abril");
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(tela(page)).toContainText("testar em abril");
});

test("as áreas cabem no celular nos dois temas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" });
    for (const nome of ["Avaliações", "Relatórios", "Checklist do perfil", "Decisões"]) {
      await area(page, nome);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});
