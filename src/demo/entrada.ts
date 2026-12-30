import { claudeDeMentira, quedas } from "./claude";

(window as any).claude = claudeDeMentira();

const faixa = document.createElement("aside");
faixa.id = "demo";
faixa.innerHTML = `<p><b>Demonstração com dados inventados.</b> A Muricy segue um roteiro, sem IA. Recarregou, voltou ao início.</p>
<div><label><input type="checkbox" data-queda="agenda"> Derrubar a agenda</label><label><input type="checkbox" data-queda="ia"> Derrubar a IA</label><a href="https://github.com/raabesmps/divino">Ver o código</a></div>`;
faixa.addEventListener("change", (e) => {
  const i = e.target as HTMLInputElement;
  quedas[i.dataset.queda as keyof typeof quedas] = i.checked;
});
document.body.prepend(faixa);
