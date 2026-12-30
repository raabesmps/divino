import { iso } from "../core";
import { claudeDeMentira, quedas } from "./claude";
import { ligarIngles, semTraducao } from "./ingles";

declare const IDIOMA: "pt" | "en";
const ingles = IDIOMA === "en";
(window as any).claude = claudeDeMentira();

const faixa = document.createElement("aside");
faixa.id = "demo";
faixa.innerHTML = `<p><b>Demonstração com dados inventados.</b> A Muricy segue um roteiro, sem IA. Recarregou, voltou ao início.</p>
<div><label><input type="checkbox" data-queda="agenda"> Derrubar a agenda</label><label><input type="checkbox" data-queda="ia"> Derrubar a IA</label>
<a id="idioma" href="${ingles ? "../" : "en/"}" lang="${ingles ? "pt-BR" : "en"}" hreflang="${ingles ? "pt-BR" : "en"}">${ingles ? "Português" : "English"}</a><a href="https://github.com/raabesmps/divino">Ver o código</a></div>
<p id="demo-estado" role="status" hidden></p>`;
const estado = faixa.querySelector<HTMLElement>("#demo-estado")!;

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function achar<T extends HTMLElement>(seletor: string): Promise<T | null> {
  for (let i = 0; i < 40; i++) {
    const e = document.querySelector<T>(seletor);
    if (e) return e;
    await espera(50);
  }
  return null;
}
/** Vai e volta uma semana: é o que faz o painel esquecer a leitura anterior e pedir a agenda de novo. */
async function relerAgenda() {
  for (const n of ["7", "0"]) {
    (await achar(`main [data-a="semana"][data-id="${n}"]`))?.click();
    await espera(60);
  }
}
async function pedirParaMuricy() {
  const campo = await achar<HTMLTextAreaElement>("#ivt:not([disabled])");
  if (!campo) return;
  campo.value = campo.placeholder;
  campo.form!.requestSubmit();
}
let vez = 0;
async function derrubar(qual: keyof typeof quedas, caiu: boolean) {
  quedas[qual] = caiu;
  const minha = ++vez;
  estado.textContent = !caiu
    ? qual === "agenda"
      ? "A agenda voltou."
      : "A IA voltou."
    : qual === "agenda"
      ? "A agenda caiu. A semana continua na tela: é a última cópia guardada, só pra consulta."
      : "A IA caiu. Mandei um pedido de exemplo: veja a Muricy avisar que falhou e oferecer o plano B.";
  estado.hidden = false;
  location.hash = "agenda";
  await espera(80);
  if (qual === "agenda") await relerAgenda();
  else if (caiu) await pedirParaMuricy();
  else document.querySelector<HTMLElement>('main [data-a="ivre"]')?.click();
  const alvo = caiu ? await achar(qual === "agenda" ? 'main .note[role="alert"]' : 'main [data-a="ivgpt"]') : null;
  if (minha === vez) alvo?.scrollIntoView({ block: "nearest" });
  if (!caiu) setTimeout(() => minha === vez && (estado.hidden = true), 5000);
}
faixa.addEventListener("change", (e) => {
  const i = e.target as HTMLInputElement;
  void derrubar(i.dataset.queda as keyof typeof quedas, i.checked);
});
faixa.querySelector<HTMLAnchorElement>("#idioma")!.addEventListener("click", (e) => {
  (e.currentTarget as HTMLAnchorElement).hash = location.hash; // troca de idioma sem sair da tela
});
document.body.prepend(faixa);

// aba que ficou aberta de um dia para o outro: recarrega, para as datas acompanharem
const abertaEm = iso(new Date());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && iso(new Date()) !== abertaEm) location.reload();
});

if (ingles) {
  ligarIngles();
  (window as any).semTraducao = semTraducao; // o teste confere que esta lista fica vazia
}
