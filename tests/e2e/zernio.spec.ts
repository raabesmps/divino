import { expect, test, type Page } from "@playwright/test";

// respostas inventadas, no formato que a API v1 devolve
const POST = "111111111111111111";
const post = (analytics: object = { impressions: 123, likes: 4, comments: 0 }) => ({
  _id: "externo-1",
  latePostId: "zernio-1",
  status: "published",
  content: "Post inventado para o teste",
  publishedAt: new Date(Date.now() - 864e5).toISOString(),
  platformPostUrl: `https://www.linkedin.com/feed/update/urn:li:share:${POST}`,
  platforms: [{ platform: "linkedin", syncStatus: "synced" }],
  analytics,
});
const lista = (posts: object[]) => ({ posts, accounts: [], pagination: { pages: 1 } });
const saude = (dias: number) => ({
  tokenStatus: { valid: dias > 0, expiresAt: new Date(Date.now() + dias * 864e5).toISOString() },
});

async function abrir(page: Page, respostas: object) {
  await page.addInitScript((r) => ((window as any).zernioDeTeste = r), respostas);
  await page.goto("/#metricas");
  await page.getByRole("button", { name: "Atualizar do Zernio" }).click();
}
const linhas = (page: Page) => page.locator("tr", { hasText: "Post inventado para o teste" });

test("coletar duas vezes não duplica o post", async ({ page }) => {
  await abrir(page, { analytics_get_analytics: lista([post(), post()]) });
  await expect(linhas(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Atualizar do Zernio" }).click();
  await expect(page.getByText("0 post(s) novo(s), 0 atualizado(s)")).toBeVisible();
  await expect(linhas(page)).toHaveCount(1);
});

test("falha nos seguidores aparece na tela e não apaga o que havia", async ({ page }) => {
  await abrir(page, { accounts_get_follower_stats: { erro: "upstream_error" } });
  await expect(page.getByRole("alert").filter({ hasText: "O último dado é de" })).toBeVisible();
  await expect(
    page
      .locator("main")
      .getByText(/\d+ seguidores/)
      .first(),
  ).toBeVisible();
});

test("falha na coleta não vira sucesso", async ({ page }) => {
  await abrir(page, { analytics_get_analytics: { erro: "server_unavailable" } });
  await expect(page.locator(".zline").first()).toContainText("O Zernio não respondeu.");
});

for (const [dias, texto] of [
  [5, "A conexão do LinkedIn no Zernio expira em"],
  [-1, "A conexão do LinkedIn no Zernio expirou."],
] as const)
  test(`aviso de conexão: ${dias} dia(s)`, async ({ page }) => {
    await abrir(page, { accounts_get_account_health: saude(dias) });
    await expect(page.getByRole("alert").filter({ hasText: texto })).toBeVisible();
  });

test("conexão saudável não mostra aviso", async ({ page }) => {
  await abrir(page, { accounts_get_account_health: saude(40) });
  await expect(page.getByRole("button", { name: "Atualizar do Zernio" })).toBeEnabled();
  await expect(page.getByRole("alert").filter({ hasText: "Zernio" })).toHaveCount(0);
});

const outro = (n: number, extra: object = {}) => ({
  ...post(),
  _id: `externo-${n}`,
  latePostId: `zernio-${n}`,
  content: `Post inventado número ${n}`,
  platformPostUrl: `https://www.linkedin.com/feed/update/urn:li:share:${String(n).repeat(18)}`,
  ...extra,
});

test("dois posts no mesmo dia viram duas linhas e não se misturam", async ({ page }) => {
  await abrir(page, { analytics_get_analytics: lista([outro(2), outro(3)]) });
  for (const n of [2, 3]) await expect(page.locator("tr", { hasText: `Post inventado número ${n}` })).toHaveCount(1);
  await page.getByRole("button", { name: "Atualizar do Zernio" }).click();
  await expect(page.getByText("0 post(s) novo(s), 0 atualizado(s)")).toBeVisible();
});

test("post sem identificador não é salvo e é avisado", async ({ page }) => {
  await abrir(page, {
    analytics_get_analytics: lista([outro(4, { _id: "", latePostId: "", platformPostUrl: "" })]),
  });
  await expect(page.getByText("1 sem identificador, não salvo(s)")).toBeVisible();
  await expect(page.locator("tr", { hasText: "Post inventado número 4" })).toHaveCount(0);
});

// publicado há 11 dias (dia sem post na demonstração): D+1 e D+7 já venceram, D+28 não
const antigo = () => ({ ...post(), publishedAt: new Date(Date.now() - 11 * 864e5).toISOString() });
const dias = (...l: [number, number][]) => ({
  data: l.map(([atras, impressions]) => ({
    date: new Date(Date.now() - atras * 864e5).toISOString().slice(0, 10),
    platform: "linkedin",
    syncStatus: "synced",
    metrics: { impressions, reach: impressions - 10, likes: 3, comments: 1, shares: 0, saves: 0 },
  })),
  pagination: { hasMore: false },
  meta: { stale: false },
});
const comparacao = async (page: Page) => {
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  return page.getByRole("row").filter({ hasText: "Post inventado para o teste" });
};
const sincronizar = async (page: Page) => {
  await page.getByRole("button", { name: "Atualizar do Zernio" }).click();
  await expect(page.getByRole("button", { name: "Atualizar do Zernio" })).toBeEnabled();
};

test("a sincronização grava os snapshots do dia exato e repetir não muda o valor", async ({ page }) => {
  await abrir(page, {
    analytics_get_analytics: lista([antigo()]),
    metrics_get_post_metrics: dias([10, 111], [4, 222], [0, 999]),
  });
  const linha = await comparacao(page);
  await expect(linha).toContainText("disponível");
  await expect(linha).toContainText("222");
  // a fonte agora diz outra coisa para o mesmo dia: vira revisão, sem linha nova
  await page.evaluate((r) => ((window as any).zernioDeTeste.metrics_get_post_metrics = r), dias([10, 111], [4, 222], [0, 5000]));
  await sincronizar(page);
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText("222");
});

test("falha na série vira erro de coleta, sem número inventado e sem derrubar o resto", async ({ page }) => {
  await abrir(page, {
    analytics_get_analytics: lista([antigo()]),
    metrics_get_post_metrics: { erro: "upstream_error" },
  });
  await expect(page.locator(".zline").first()).toContainText("Atualizado do Zernio");
  const linha = await comparacao(page);
  await expect(linha).toContainText("erro de coleta");
  await expect(linha).not.toContainText("123");
});

test("sem trava nada é gravado no histórico e o bloqueio aparece", async ({ page }) => {
  await page.addInitScript(() => ((window as any).travaDeTeste = "fora"));
  await abrir(page, {
    analytics_get_analytics: lista([antigo()]),
    metrics_get_post_metrics: dias([10, 111], [4, 222]),
  });
  await expect(page.locator(".zline").first()).toContainText("Atualizado do Zernio");
  const linha = await comparacao(page);
  await expect(page.getByRole("alert").filter({ hasText: "Histórico bloqueado" })).toBeVisible();
  await expect(linha).toContainText("a coletar");
  await expect(linha).not.toContainText("222");
});

test("reconsultar à mão traz a correção e mostra o original", async ({ page }) => {
  await abrir(page, {
    analytics_get_analytics: lista([antigo()]),
    metrics_get_post_metrics: dias([10, 111], [4, 222]),
  });
  const linha = await comparacao(page);
  await expect(linha).toContainText("222");
  await page.evaluate((r) => ((window as any).zernioDeTeste.metrics_get_post_metrics = r), dias([10, 111], [4, 333]));
  await linha.getByRole("button").click();
  await page.getByRole("button", { name: "Reconsultar no Zernio" }).click();
  await expect(page.getByText("Histórico atualizado.")).toBeVisible();
  await expect(linha).toContainText("333");
  await expect(page.locator(".p5k")).toContainText("original: 222 impressões");
});
