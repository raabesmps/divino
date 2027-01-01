import { expect, test, type Page } from "@playwright/test";

// dados sintéticos da demonstração; “hoje” é quarta, 10/03/2027
test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2027-03-10T09:00:00-03:00"));
  await page.goto("/#pauta");
});

const vista = (page: Page, nome: string) =>
  page.getByRole("group", { name: "Como ver a pauta" }).getByRole("button", { name: nome, exact: true }).click();
const dialogo = (page: Page) => page.locator("#dlg");
const abrirPost = async (page: Page, titulo: string) => {
  await vista(page, "Produção");
  await page.locator(".deliv", { hasText: titulo }).getByRole("button", { name: "Abrir" }).click();
  await dialogo(page).locator(".ed-post summary").first().click();
};

test("calendário anual mostra os 12 meses, troca de ano e leva ao dia", async ({ page }) => {
  await vista(page, "Ano");
  await expect(page.locator(".ed-ano section")).toHaveCount(12);
  await page.getByRole("button", { name: "Próximo ano" }).click();
  await expect(page.getByRole("heading", { name: "Calendário anual de 2028" })).toBeVisible();
  await page.getByRole("button", { name: "Este ano" }).click();
  await page.locator('.ed-mini [data-id="2027-03-11"]').click();
  await expect(page.locator(".cgrid.semana")).toBeVisible();
});

test("semana e mês continuam, com as pautas planejadas marcadas", async ({ page }) => {
  await expect(page.locator(".cchip.ed-ideia").first()).toBeVisible();
  await page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Mês" }).click();
  await expect(page.locator(".cgrid.mes .cchip.ed-marco")).toContainText("Meta do mês");
});

test("agendamento feito fora aparece só para leitura", async ({ page }) => {
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await vista(page, "Produção");
  const linha = page.locator(".deliv", { hasText: "Aviso agendado direto no Zernio" });
  await expect(linha).toContainText("Origem: Zernio");
  await vista(page, "Calendário");
  await page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Mês" }).click();
  await page.locator(".cchip.ed-externo").click();
  await expect(dialogo(page)).toContainText("Nada é criado nem alterado");
  await expect(dialogo(page).getByRole("button", { name: "Salvar" })).toHaveCount(0);
});

test("ideia do banco vira rascunho uma vez só, levando pilar, data e horário", async ({ page }) => {
  await page.goto("/#radar");
  await page.getByRole("button", { name: /Banco de ideias/ }).click();
  const cartao = page.locator("article", { hasText: "I-0001" });
  await cartao.getByRole("button", { name: "Virar rascunho" }).click();
  await dialogo(page).locator(".ed-post summary").first().click();
  await expect(dialogo(page).locator('[name="pilar"]')).toHaveValue("Mini-aulas técnicas");
  await expect(dialogo(page).locator('[name="hora_planejada"]')).toHaveValue("08:30");
  await dialogo(page).getByRole("button", { name: "Salvar", exact: true }).click();
  await dialogo(page).getByRole("button", { name: "Fechar" }).click();
  await expect(cartao.getByRole("button", { name: "Abrir rascunho" })).toBeVisible();
  await expect(cartao.getByRole("button", { name: "Virar rascunho" })).toHaveCount(0);
});

test("ideia nova recebe identificador", async ({ page }) => {
  await page.goto("/#radar");
  await page.getByRole("button", { name: /Banco de ideias/ }).click();
  await page.getByRole("button", { name: "+ Ideia no banco" }).click();
  await dialogo(page).locator('[name="titulo"]').fill("Ideia de teste");
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("article", { hasText: "Ideia de teste" })).toContainText("I-0003");
});

test("alterar conteúdo aprovado derruba a aprovação", async ({ page }) => {
  await abrirPost(page, "Como escolhi a fila");
  await dialogo(page).getByRole("button", { name: "Medium" }).click();
  await dialogo(page).locator('textarea[name="medium"]').fill("Outro artigo.");
  await dialogo(page).getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(dialogo(page).getByRole("button", { name: "Aprovar texto e continuar" })).toBeVisible();
});

test("marcar material não mexe na aprovação", async ({ page }) => {
  await abrirPost(page, "Como escolhi a fila");
  await dialogo(page).locator('[data-mat="capa"]').selectOption("ok");
  await expect(dialogo(page).locator('[data-mat="capa"]')).toHaveValue("ok");
  await expect(dialogo(page).getByRole("button", { name: "Aprovar texto e continuar" })).toHaveCount(0);
});

test("adiar exige motivo; agendado não se cancela por aqui", async ({ page }) => {
  await abrirPost(page, "Bastidores da Fila de Pão");
  await dialogo(page).getByText("Adiar ou cancelar").click();
  await dialogo(page).getByRole("button", { name: "Adiar", exact: true }).click();
  await expect(page.locator("#toast")).toContainText("motivo");
  await dialogo(page).locator("[data-motivo]").fill("sem capa ainda");
  await dialogo(page).locator("[data-novodia]").fill("2027-03-20");
  await dialogo(page).getByRole("button", { name: "Adiar", exact: true }).click();
  await expect(dialogo(page).getByText("Adiada: sem capa ainda")).toBeVisible();
  await dialogo(page).getByRole("button", { name: "Fechar" }).click();
  await abrirPost(page, "O bug que só aparecia");
  await expect(dialogo(page).getByText("Adiar ou cancelar")).toHaveCount(0);
});

test("experimentos simultâneos ficam guardados e não aceitam resultado antes do início", async ({ page }) => {
  await vista(page, "Experimentos");
  await page.getByRole("button", { name: "+ Experimento" }).click();
  const d = dialogo(page);
  await d.locator('[name="titulo"]').fill("Teste de horário");
  await d.locator('[name="hipotese"]').fill("De manhã rende mais.");
  await d.locator('[name="inicio"]').fill("2027-04-01");
  await d.locator('[name="fim"]').fill("2027-04-30");
  await d.locator('[name="resultado"]').fill("deu certo");
  await d.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("#toast")).toContainText("ainda não começou");
  await d.locator('[name="resultado"]').fill("");
  await d.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator(".ed-exp")).toHaveCount(2);
  await expect(page.locator(".ed-exp", { hasText: "Teste de horário" })).toContainText("planejado");
  await expect(page.locator(".ed-exp").first()).toContainText("indisponível");
});
