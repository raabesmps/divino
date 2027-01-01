import { expect, test } from "@playwright/test";

// dados sintéticos; nada fala com a rede
test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2027-03-10T09:00:00-03:00"));
  await page.goto("/#radar");
  await page.getByRole("button", { name: /^Importação/ }).click();
});

const pauta = {
  id: "2027-03-12-exemplo",
  criado_em: "2027-03-10T08:00:00-03:00",
  categoria: "novidade",
  subtipo: null,
  dia_sugerido: "2027-03-12",
  titulo: "Pauta inventada do teste",
  linkedin: "Texto inventado.",
  fontes: [],
  validacao: null,
  status: "aguardando_aprovacao",
};
const arquivo = { name: "exemplo.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(pauta)) };

test("prévia, confirmação e repetição não duplicada", async ({ page }) => {
  await page.getByLabel("Arquivos de pautas").setInputFiles(arquivo);
  await expect(page.getByText("Novo: Pauta inventada do teste")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("commit manual")).toBeVisible();
  await page.getByLabel("Arquivos de pautas").setInputFiles(arquivo);
  await expect(page.getByText("Nada a gravar.")).toBeVisible();
});

test("conflito espera a decisão dela", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Conflitos (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Manter o do painel" }).click();
  await expect(page.getByRole("heading", { name: "Conflitos (0)" })).toBeVisible();
});
