import { expect, test, type Page } from "@playwright/test";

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

/** Escolhe o arquivo de novo se a tela se redesenhar e levar junto o campo recém-preenchido. */
const escolher = (page: Page, esperado: string) =>
  expect(async () => {
    await page.getByLabel("Arquivos de pautas").setInputFiles(arquivo);
    await expect(page.getByText(esperado)).toBeVisible({ timeout: 1000 });
  }).toPass();

test("prévia, confirmação e repetição não duplicada", async ({ page }) => {
  await escolher(page, "Novo: Pauta inventada do teste");
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("commit manual")).toBeVisible();
  await escolher(page, "Nada a gravar.");
});

test("conflito espera a decisão dela", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Conflitos (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Manter o do painel" }).click();
  await expect(page.getByRole("heading", { name: "Conflitos (0)" })).toBeVisible();
});

test("o que mudou no banco depois da prévia não é sobrescrito", async ({ page }) => {
  await escolher(page, "Novo: Pauta inventada do teste");
  // outra ponta cria o mesmo item antes da confirmação
  await page.evaluate(async () => {
    const db = await (window as any).claude.use("db");
    await db.doc("topicos/muse-2027-03-12-exemplo").set({ muse_id: "2027-03-12-exemplo", titulo: "Escrito por ela" });
  });
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("O painel mudou depois da prévia")).toBeVisible();
  const titulo = await page.evaluate(async () => {
    const db = await (window as any).claude.use("db");
    return (await db.doc("topicos/muse-2027-03-12-exemplo").get()).data().titulo;
  });
  expect(titulo).toBe("Escrito por ela");
});

test("do Radar ao rascunho, só a aprovação dela aprova e nada é agendado", async ({ page }) => {
  await escolher(page, "Novo: Pauta inventada do teste");
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText("commit manual")).toBeVisible();
  await page.locator('[data-a="radar"][data-id="tech"]').click();
  await page.locator('[data-a="draft"][data-id="muse-2027-03-12-exemplo"]').first().click();
  await page.locator('dialog [data-d="salvar"]').click();
  const rascunho = () =>
    page.evaluate(async () => {
      const db = await (window as any).claude.use("db");
      return new Promise<any>((ok) => {
        const parar = db.collection("rascunhos").onSnapshot((q: any) => {
          const r = q.docs.map((d: any) => d.data()).find((x: any) => x.muse_id === "2027-03-12-exemplo");
          setTimeout(() => (parar(), ok(r)), 0);
        });
      });
    });
  await expect.poll(async () => (await rascunho())?.status).toBe("rascunho");
  expect((await rascunho()).agendar_data || "").toBe("");
  await page.locator('dialog [data-d="aprovar"]').click();
  await expect.poll(async () => (await rascunho()).status).toBe("aprovado");
  expect((await rascunho()).agendar_data || "").toBe("");
});
