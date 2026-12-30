import { claudeDeMentira, quedas } from "./claude";
import { ligarIngles, semTraducao } from "./ingles";

declare const IDIOMA: "pt" | "en";
const ingles = IDIOMA === "en";
(window as any).claude = claudeDeMentira();

const faixa = document.createElement("aside");
faixa.id = "demo";
faixa.innerHTML = `<p><b>Demonstração com dados inventados.</b> A Muricy segue um roteiro, sem IA. Recarregou, voltou ao início.</p>
<div><label><input type="checkbox" data-queda="agenda"> Derrubar a agenda</label><label><input type="checkbox" data-queda="ia"> Derrubar a IA</label>
<a id="idioma" href="${ingles ? "../" : "en/"}" lang="${ingles ? "pt-BR" : "en"}" hreflang="${ingles ? "pt-BR" : "en"}">${ingles ? "Português" : "English"}</a><a href="https://github.com/raabesmps/divino">Ver o código</a></div>`;
faixa.addEventListener("change", (e) => {
  const i = e.target as HTMLInputElement;
  quedas[i.dataset.queda as keyof typeof quedas] = i.checked;
});
faixa.querySelector<HTMLAnchorElement>("#idioma")!.addEventListener("click", (e) => {
  (e.currentTarget as HTMLAnchorElement).hash = location.hash; // troca de idioma sem sair da tela
});
document.body.prepend(faixa);

if (ingles) {
  ligarIngles();
  (window as any).semTraducao = semTraducao; // o teste confere que esta lista fica vazia
}
