import { expect, test, type Page } from "@playwright/test";

const TELAS = [
  "visao",
  "agenda",
  "pauta",
  "radar",
  "projetos",
  "vagas",
  "comedia",
  "metricas",
  "oportunidades",
  "resumo",
  "eventos",
  "agentes",
];

test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (r) => r.abort());
  await page.clock.setFixedTime(new Date("2027-03-10T09:00:00-03:00")); // quarta
});
const conversar = async (page: Page, texto: string) => {
  await page.goto("/#agenda");
  await page.fill("#ivt", texto);
  await page.locator("#ivf button").click();
};
const gravados = (page: Page) => page.locator("main").getByText("Pronto, gravei 1 mudança");

for (const [nome, viewport] of [
  ["computador", { width: 1280, height: 860 }],
  ["celular", { width: 390, height: 844 }],
] as const)
  for (const colorScheme of ["light", "dark"] as const)
    test(`todas as telas abrem sem erro: ${nome}, ${colorScheme}`, async ({ page }) => {
      const erros: string[] = [];
      page.on("pageerror", (e) => erros.push(e.message));
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const t of TELAS) {
        await page.goto(`/#${t}`);
        await expect(page.locator("main h1, main h2").first()).toBeVisible();
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(sobra, `a tela ${t} passa da largura`).toBeLessThanOrEqual(0);
        if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${t}-${nome}-${colorScheme}.png` });
      }
      expect(erros).toEqual([]);
    });

test("nada é gravado antes de aprovar", async ({ page }) => {
  await conversar(page, "marca academia quinta às 18h");
  await expect(page.locator(".ivplan")).toContainText("Academia");
  await expect(gravados(page)).toHaveCount(0);
  await page.locator('[data-a="ivok"]').click();
  await expect(gravados(page)).toBeVisible();
});

test("a proposta avisa do choque com a agenda só de leitura", async ({ page }) => {
  await conversar(page, "marca treino amanhã às 15h");
  await expect(page.locator(".ivplan")).toContainText("Entrevista com a Ponte Fictícia");
});

test("sem a IA, a tela oferece o plano B", async ({ page }) => {
  await page.goto("/#agenda");
  await page.getByLabel("Derrubar a IA").check();
  await page.fill("#ivt", "marca academia quinta às 18h");
  await page.locator("#ivf button").click();
  await expect(page.locator('[data-a="ivgpt"]')).toBeVisible();
});

test("os dados voltam ao início quando a página recarrega", async ({ page }) => {
  await conversar(page, "marca academia quinta às 18h");
  await page.locator('[data-a="ivok"]').click();
  await expect(gravados(page)).toBeVisible();
  await page.reload();
  await expect(page.locator("#ivt")).toBeVisible();
  await expect(gravados(page)).toHaveCount(0);
});

test("sem a agenda, a tela explica e o resto continua de pé", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto("/#vagas");
  await page.getByLabel("Derrubar a agenda").check();
  await page.goto("/#agenda");
  await page.locator("main button", { hasText: "›" }).click();
  await page.locator("main button", { hasText: "Esta semana" }).click();
  await expect(page.locator("main")).toContainText("esta é a cópia de");
  await expect(page.locator("main")).toContainText("Dentista");
  await page.goto("/#vagas");
  await expect(page.locator("main")).toContainText("Ponte Fictícia");
  expect(erros).toEqual([]);
});

test("o editor de post abre com a prévia", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto("/#pauta");
  await page.locator('main [data-a="texto"]').first().click();
  await expect(page.locator("#dlg .preview")).toBeVisible();
  expect(erros).toEqual([]);
});

test.describe("em inglês", () => {
  const faltando = (page: Page) => page.evaluate(() => [...(window as any).semTraducao]);

  for (const viewport of [
    { width: 1280, height: 860 },
    { width: 390, height: 844 },
  ])
    test(`nenhuma tela mostra texto sem tradução: ${viewport.width}px`, async ({ page }) => {
      const erros: string[] = [];
      page.on("pageerror", (e) => erros.push(e.message));
      await page.setViewportSize(viewport);
      for (const t of TELAS) {
        await page.goto(`/en/#${t}`);
        await expect(page.locator("main h1, main h2").first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), t).toBeLessThanOrEqual(0);
      }
      expect(await faltando(page)).toEqual([]);
      expect(erros).toEqual([]);
    });

  test("a Muricy entende o pedido e avisa do choque", async ({ page }) => {
    await page.goto("/en/#agenda");
    await page.fill("#ivt", "book the gym tomorrow at 3pm");
    await page.locator("#ivf button").click();
    await expect(page.locator(".ivplan")).toContainText("Interview with Fictional Bridge");
    await page.locator('[data-a="ivok"]').click();
    await expect(page.locator("main")).toContainText("Done, I saved 1 change");
    expect(await faltando(page)).toEqual([]);
  });

  test("traduzir a tela não muda o que é gravado", async ({ page }) => {
    await page.goto("/en/#vagas");
    await page.locator('main [data-a="edit"][data-c="vagas"][data-id="ponte"]').click();
    await expect(page.locator('#dlg [name="status"]')).toHaveValue("em_processo");
    await page.locator("#dlg").getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator("#dlg")).toBeHidden();
    const v = await page.evaluate(async () => (await (await (window as any).claude.use("db")).doc("vagas/ponte").get()).data());
    expect(v.status).toBe("em_processo");
  });

  test("dá para trocar de idioma na mesma tela", async ({ page }) => {
    await page.goto("/en/#vagas");
    await page.locator("#idioma").click();
    await expect(page.locator("main h1")).toContainText("Vagas");
    await page.locator("#idioma").click();
    await expect(page.locator("main h1")).toContainText("Jobs");
  });
});
