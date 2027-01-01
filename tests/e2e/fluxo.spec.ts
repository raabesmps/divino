import { expect, test, type Page } from "@playwright/test";

// fluxo guiado do post nos três casos de homologação, só com dados inventados; “hoje” é quarta, 10/03/2027
const ARQUIVO = "https://media.zernio.com/temp/1_abc_capa.png";
const ZERNIO = {
  media_generate_upload_link: { texto: "https://zernio.com/upload/aaaabbbbccccddddeeeeffff00001111" },
  media_check_upload_status: { arquivos: [ARQUIVO] },
  posts_create_post: { post: { _id: "zernio-novo" } },
  posts_get_post: { post: { _id: "zernio-novo", status: "scheduled", scheduledFor: "2027-03-13T11:30:00.000Z" } },
};

const dlg = (page: Page) => page.locator("#dlg");
const principal = (page: Page) => dlg(page).locator(".dock .principal");
const passo = (page: Page) => dlg(page).locator('.passos [aria-current="step"]');
const campo = (page: Page, nome: string) => dlg(page).locator(`[name="${nome}"]`);
const lerRascunho = (page: Page, titulo: string) =>
  page.evaluate(async (t) => {
    const db = await (window as any).claude.use("db");
    return new Promise<any>((ok) => {
      const sair = db.collection("rascunhos").onSnapshot((s: any) => {
        queueMicrotask(() => sair());
        ok(s.docs.map((d: any) => d.data()).find((x: any) => x.titulo === t));
      });
    });
  }, titulo);
const confirmar = (page: Page, nome: string) => dlg(page).locator("#zconf").getByRole("button", { name: nome }).click();
const voltarParaRascunho = async (page: Page) => {
  await dlg(page).getByText("Mais opções", { exact: true }).click();
  await dlg(page).getByRole("button", { name: "Voltar pra rascunho" }).click();
};
const miniAula = async (page: Page) => {
  await page.goto("/#radar");
  await page.getByRole("button", { name: /Banco de ideias/ }).click();
  await page.locator("article", { hasText: "I-0001" }).getByRole("button", { name: "Virar rascunho" }).click();
};

test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2027-03-10T09:00:00-03:00"));
  await page.addInitScript((r) => ((window as any).zernioDeTeste = r), ZERNIO);
});

test("mini-aula: do rascunho ao agendamento, com uma ação principal por passo", async ({ page }) => {
  await miniAula(page);
  await expect(passo(page)).toHaveText("Revisão");
  await expect(principal(page)).toHaveText("Aprovar texto e continuar");
  await expect(campo(page, "dia_sugerido")).toHaveValue("2027-03-13");
  await expect(campo(page, "hora_planejada")).toHaveValue("08:30");
  // o que é avançado começa recolhido
  await expect(campo(page, "pilar")).toBeHidden();
  const titulo = await campo(page, "titulo").inputValue();
  await campo(page, "linkedin").fill("Índice não é mágica: é um sumário.");

  await principal(page).click();
  await expect(passo(page)).toHaveText("Preparação e agendamento");
  await expect(campo(page, "agendar_data")).toHaveValue("2027-03-13");
  await expect(campo(page, "agendar_data")).toBeInViewport();
  await expect(campo(page, "agendar_hora")).toHaveValue("08:30");
  await expect(principal(page)).toHaveText("Confirmar agendamento");

  // voltar para rascunho e avançar de novo preserva o que foi escrito
  await voltarParaRascunho(page);
  await expect(passo(page)).toHaveText("Revisão");
  await expect(campo(page, "linkedin")).toHaveValue("Índice não é mágica: é um sumário.");
  await principal(page).click();

  await dlg(page).getByRole("button", { name: "Anexar imagem ou vídeo" }).click();
  await dlg(page).getByRole("button", { name: "2. Já enviei o arquivo" }).click();
  await expect(dlg(page).locator(".anexo")).toContainText("capa.png");

  // confirmar abre um resumo; desistir não envia nada
  await principal(page).click();
  await expect(dlg(page).locator("#zconf")).toContainText("capa.png");
  await confirmar(page, "Voltar");
  expect((await lerRascunho(page, titulo)).status).toBe("aprovado");

  await principal(page).click();
  await confirmar(page, "Enviar ao Zernio");
  await expect.poll(async () => (await lerRascunho(page, titulo)).status).toBe("agendado");
  await expect(passo(page)).toHaveText("Agendado");
  await expect(principal(page)).toHaveText("Conferir publicação");
});

test("espontânea: escolher avisa sobre a outra opção e não a apaga", async ({ page }) => {
  await page.goto("/#pauta");
  await page.getByRole("button", { name: "Escolher a pauta" }).first().click();
  await dlg(page).getByRole("button", { name: "Escolher esta" }).first().click();
  await expect(dlg(page).locator("h2")).toContainText("Espontânea B");
  await page.getByRole("button", { name: "Aceitar e descartar as outras" }).click();
  await expect.poll(async () => (await lerRascunho(page, "Espontânea B")).status).toBe("descartado");
  const b = await lerRascunho(page, "Espontânea B");
  expect(b.linkedin).toContain("Documentação");
  expect((await lerRascunho(page, "Espontânea A")).status).toBe("rascunho");
});

test("na semana, a espontânea de opção única mostra o horário planejado", async ({ page }) => {
  await page.goto("/#pauta");
  const dia = page.locator(".week7 .edp", { has: page.getByRole("button", { name: "Escolher a pauta" }) });
  await expect(dia.locator("b")).toHaveCount(0);
  await page.evaluate(async () => {
    const db = await (window as any).claude.use("db");
    const doc = async (id: string, troca: object) => {
      const antes = (await db.doc(`rascunhos/${id}`).get()).data();
      await db.doc(`rascunhos/${id}`).set({ ...antes, ...troca });
    };
    await doc("r4", { hora_planejada: "12:15" });
    await doc("r5", { status: "descartado" });
  });
  const unico = page.locator(".week7 .edp", { hasText: "Espontânea A" });
  await expect(unico.locator("b")).toHaveText("12:15");
});

test("artigo bilíngue: os três textos sobrevivem a aprovar e voltar", async ({ page }) => {
  await page.goto("/#pauta");
  await page.getByRole("button", { name: "+ Escrever" }).first().click();
  await campo(page, "categoria").selectOption("artigo");
  await campo(page, "titulo").fill("Artigo em duas línguas");
  await campo(page, "dia_sugerido").fill("2027-03-16");
  await campo(page, "linkedin").fill("Chamada em português.");
  const aba = (nome: string) => dlg(page).locator("#tb").getByRole("button", { name: nome }).click();
  await aba("Medium");
  await campo(page, "medium").fill("Full text in English.");
  await aba("dev.to");
  await campo(page, "devto").fill("Dev.to version.");
  await principal(page).click();
  await expect(passo(page)).toHaveText("Preparação e agendamento");
  await expect(campo(page, "agendar_data")).toHaveValue("2027-03-16");
  await voltarParaRascunho(page);
  const r = await lerRascunho(page, "Artigo em duas línguas");
  expect([r.linkedin, r.medium, r.devto]).toEqual(["Chamada em português.", "Full text in English.", "Dev.to version."]);
});

test("um agendamento que já existe não é trocado pelo planejamento", async ({ page }) => {
  await miniAula(page);
  await campo(page, "linkedin").fill("Texto.");
  await principal(page).click();
  await campo(page, "agendar_hora").fill("15:45");
  await dlg(page).getByRole("button", { name: "Salvar", exact: true }).click();
  await voltarParaRascunho(page);
  await principal(page).click();
  await expect(campo(page, "agendar_hora")).toHaveValue("15:45");
});

for (const tema of ["light", "dark"] as const)
  for (const viewport of [
    { width: 1280, height: 860 },
    { width: 390, height: 844 },
  ])
    test(`a próxima ação está à vista: ${viewport.width}px, ${tema}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: tema });
      await page.setViewportSize(viewport);
      await miniAula(page);
      await expect(principal(page)).toBeInViewport();
      await campo(page, "linkedin").fill("Texto.");
      await principal(page).click();
      await expect(campo(page, "agendar_data")).toBeInViewport();
      await expect(principal(page)).toBeInViewport();
      const sobra = await dlg(page)
        .locator(".dlg")
        .evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(sobra).toBeLessThanOrEqual(0);
    });

test("em inglês, o editor e a confirmação não deixam texto sem tradução", async ({ page }) => {
  await page.goto("/en/#pauta");
  await page.locator('main [data-a="newday"]').first().click();
  await campo(page, "titulo").fill("Demo");
  await campo(page, "linkedin").fill("Demo");
  await principal(page).click();
  await expect(campo(page, "agendar_data")).toBeVisible();
  await principal(page).click();
  await expect(dlg(page).locator("#zconf")).toBeVisible();
  // o título digitado no teste não é texto do painel
  const faltam = await page.evaluate(() => [...(window as any).semTraducao] as string[]);
  expect(faltam.filter((x) => !x.startsWith("Demo"))).toEqual([]);
});
