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

test("derrubar a IA mostra o plano B na hora, e ligar de novo responde", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Derrubar a IA").check();
  await expect(page.locator("#demo-estado")).toContainText("A IA caiu");
  await expect(page.locator('[data-a="ivgpt"]')).toBeInViewport();
  await page.getByLabel("Derrubar a IA").uncheck();
  await expect(page.locator(".ivplan")).toContainText("Academia");
});

test("os dados voltam ao início quando a página recarrega", async ({ page }) => {
  await conversar(page, "marca academia quinta às 18h");
  await page.locator('[data-a="ivok"]').click();
  await expect(gravados(page)).toBeVisible();
  await page.reload();
  await expect(page.locator("#ivt")).toBeVisible();
  await expect(gravados(page)).toHaveCount(0);
});

test("derrubar a agenda mostra a cópia na hora, e ligar de novo volta ao normal", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto("/#vagas");
  await page.getByLabel("Derrubar a agenda").check();
  await expect(page.locator('main .note[role="alert"]')).toContainText("esta é a cópia de");
  await expect(page.locator("main")).toContainText("Dentista");
  await page.getByLabel("Derrubar a agenda").uncheck();
  await expect(page.locator('main .note[role="alert"]')).toHaveCount(0);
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
  await page.locator("#dlg").getByText("Prévia do texto", { exact: true }).click();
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

// de 02/01 (sábado) até o fim do ano, em fusos diferentes
for (const [quando, timezoneId, dia] of [
  ["2027-01-02T10:00:00-03:00", "America/Sao_Paulo", "02/01"],
  ["2027-02-28T10:00:00-03:00", "Europe/Lisbon", "28/02"],
  ["2027-06-16T14:00:00-03:00", "America/Los_Angeles", "16/06"],
  ["2027-12-31T12:00:00-03:00", "Asia/Tokyo", "01/01"],
] as const)
  test.describe(`aberta em ${quando.slice(0, 10)}, ${timezoneId}`, () => {
    test.use({ timezoneId });
    test("as datas acompanham o dia da visita", async ({ page }) => {
      await page.clock.setFixedTime(new Date(quando));
      await page.goto("/#agenda");
      const dias = page.locator("main .wk > *");
      await expect(page.locator(`main [aria-label$="${dia}"]`)).toHaveCount(1);
      await expect(page.locator("main .ev").nth(5)).toBeVisible(); // a semana nunca abre vazia
      expect(await dias.count()).toBe(8);
      await page.fill("#ivt", "marca treino amanhã às 15h");
      await page.locator("#ivf button").click();
      await expect(page.locator(".ivplan")).toContainText("Entrevista com a Ponte Fictícia (15:30 às 16:15)");
    });
  });

test.describe("Projeto 5K", () => {
  const abrir = async (page: Page, caminho = "/") => {
    await page.goto(`${caminho}#metricas`);
    await page.locator('[data-a="mtab"][data-id="5k"]').click();
    await expect(page.locator(".p5k")).toBeVisible();
  };
  const ler = (page: Page, doc: string) =>
    page.evaluate(async (d) => (await (await (window as any).claude.use("db")).doc(d).get()).data(), doc);

  for (const viewport of [
    { width: 1280, height: 860 },
    { width: 390, height: 844 },
  ])
    for (const colorScheme of ["light", "dark"] as const)
      test(`abre sem erro e sem passar da largura: ${viewport.width}px, ${colorScheme}`, async ({ page }) => {
        const erros: string[] = [];
        page.on("pageerror", (e) => erros.push(e.message));
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await abrir(page);
        await expect(page.locator(".p5k")).toContainText("Dados sintéticos");
        await expect(page.locator(".p5k table").last().locator("tbody tr")).toHaveCount(12);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        if (process.env.FOTOS)
          await page.screenshot({ path: `${process.env.FOTOS}/5k-${viewport.width}-${colorScheme}.png`, fullPage: true });
        expect(erros).toEqual([]);
      });

  test("em inglês não sobra texto sem tradução", async ({ page }) => {
    await abrir(page, "/en/");
    await expect(page.locator(".p5k")).toContainText("Month by month");
    expect(await page.evaluate(() => [...(window as any).semTraducao])).toEqual([]);
  });

  test("grava a configuração uma vez e não sobrescreve metas revistas", async ({ page }) => {
    await abrir(page);
    await expect.poll(async () => (await ler(page, "config/projeto5k"))?.baseline).toBe(585);
    await page.evaluate(async () => {
      const db = await (window as any).claude.use("db");
      const salvo = (await db.doc("config/projeto5k").get()).data();
      await db.doc("config/projeto5k").set({ ...salvo, meta: 6000 });
    });
    await page.locator('[data-a="mtab"][data-id="posts"]').click();
    await page.locator('[data-a="mtab"][data-id="5k"]').click();
    await expect(page.locator(".p5k")).toContainText("585 a 6.000");
    expect((await ler(page, "config/projeto5k")).meta).toBe(6000);
  });
});

test.describe("Comparar posts", () => {
  const abrir = async (page: import("@playwright/test").Page) => {
    await page.goto("/#metricas");
    await page.getByRole("button", { name: "Comparar", exact: true }).click();
    return page.getByRole("region", { name: "Comparação de posts" });
  };

  test("compara na mesma idade, mostra situações e abre o detalhe", async ({ page }) => {
    const tela = await abrir(page);
    await expect(tela).toContainText("Dados sintéticos");
    await expect(tela).toContainText("têm número em D+7");
    await expect(tela).toContainText("erro de coleta");
    await expect(tela).toContainText("sem cobertura histórica");
    await page.getByRole("combobox", { name: "Idade do post" }).selectOption("d28");
    await expect(tela).toContainText("pendente");
    await page.getByRole("combobox", { name: "Distribuição" }).selectOption("misto");
    await expect(tela.getByRole("region", { name: "Posts na mesma idade" }).getByRole("row")).toHaveCount(2);
    await tela.getByRole("region", { name: "Posts na mesma idade" }).getByRole("button").click();
    await expect(tela).toContainText("custo por clique pago");
    await expect(tela).toContainText("Impressões dia a dia");
    await tela.getByRole("button", { name: "Fechar" }).click();
    await expect(tela).not.toContainText("Impressões dia a dia");
  });

  test("baixa o resumo estruturado", async ({ page }) => {
    const tela = await abrir(page);
    const baixa = page.waitForEvent("download");
    await tela.getByRole("button", { name: "Baixar resumo" }).click();
    const caminho = await (await baixa).path();
    const resumo = JSON.parse((await import("node:fs")).readFileSync(caminho, "utf8"));
    expect(resumo.corte).toBe("d7");
    expect(resumo.medidos).toBeLessThanOrEqual(resumo.elegiveis);
  });

  for (const width of [1280, 390])
    test(`em inglês não sobra texto sem tradução na comparação e no detalhe: ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/en/#metricas");
      await page.locator('[data-a="mtab"][data-id="hist"]').click();
      const posts = page.locator('.p5k [data-a="hpost"][aria-expanded]');
      const total = await posts.count();
      for (let i = 0; i < total; i++) {
        await posts.nth(i).click();
        await expect(page.locator('[data-a="hre"]')).toBeVisible();
      }
      expect(await page.evaluate(() => [...(window as any).semTraducao])).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });

  test("cabe no celular", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abrir(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
