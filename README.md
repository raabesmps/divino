# Divino Agentes Clube

[English version](README.en.md)

Um painel pessoal com uma equipe de agentes. Eles pesquisam, leem e organizam; **quem decide sou eu**. Nada vai para a agenda ou para as redes sem um clique meu.

**[Abrir a demonstração](https://raabesmps.github.io/divino/)** ([em inglês](https://raabesmps.github.io/divino/en/)). Sem login, com uma pessoa inventada e respostas roteirizadas, sem IA de verdade. A demonstração usa a mesma tela e as mesmas regras do meu painel.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/hoje-escuro.png">
  <img alt="Tela Hoje do Divino, com a saudação, a agenda do dia e a lista do que precisa de atenção" src="docs/imagens/hoje-claro.png">
</picture>

## O problema

Minha semana estava espalhada: duas agendas, e-mails de vaga, posts para escrever, repositórios parados. Eu gastava energia lembrando de olhar cada lugar. O Divino junta tudo e responde a uma pergunta: o que precisa de mim hoje?

## A equipe

Os nomes homenageiam personagens de *Avenida Brasil*.

| Agente | Cuida de | Não pode |
| --- | --- | --- |
| **Muricy** | Agenda: conversa, aponta choques e propõe mudanças | Gravar sem aprovação |
| **Nina** | Vagas: lê os e-mails, atualiza candidaturas e deixa respostas prontas | Enviar e-mail |
| **Max** | Pautas: traz para o painel as que outro agente escreveu | Escrever no repositório de pautas, publicar |
| **Débora** | Shows de comédia | Comprar ingresso |
| **Jorginho** | Saúde dos repositórios | Fazer commit, abrir issue ou PR |
| **Suelen** | Eventos e hackathons | Fazer inscrição |
| **Lucinda** | Voluntariado | Fazer inscrição |
| **Cadinho** | Métricas de conteúdo | Publicar |
| **Nilo** | Faxina da caixa de entrada | Apagar de vez |

A ficha de cada um está em [docs/agentes.md](docs/agentes.md).

## O que vale olhar no código

- **A IA propõe, o código confere.** Toda mudança de agenda passa por [`propostas.ts`](src/core/propostas.ts): id inventado, data impossível, choque de horário e agenda só de leitura são barrados antes de aparecer na tela.
- **Plano B em camadas.** Outro modelo, depois copiar e colar em outra IA com a mesma validação, e a última cópia da agenda quando o Google não responde. Experimente os botões "Derrubar" da demonstração.
- **Custo à vista.** O que é medido e o que é estimado aparecem separados. Modelo sem preço conhecido fica "sem medição", nunca zero.
- **Avaliação da Muricy.** 24 pedidos com resposta esperada, corrigidos por regra. Veja o [estado atual](docs/medicao.md).

## Rodar

Precisa de Node 22 ou mais novo.

```bash
npm ci
npm run demo      # constrói e abre em http://127.0.0.1:4173
npm test          # regras
npx playwright install chromium && npm run test:tela
```

A avaliação chama a API da Anthropic e custa dinheiro: `ANTHROPIC_API_KEY=... npm run avaliar`.

## Documentos

[Arquitetura](docs/arquitetura.md) · [Agentes](docs/agentes.md) · [Decisões](docs/decisoes/README.md) · [Segurança](docs/seguranca.md) · [Medição](docs/medicao.md)

## Limites conhecidos

- O painel de verdade roda dentro do Claude, como artefato privado. Este repositório não instala os agentes nem conecta as suas contas.
- `src/app/app.js` é um arquivo grande, em JavaScript, que cresceu com o uso. As regras já saíram para `src/core`, em TypeScript e com testes. A tela ainda não.
- O projeto foi feito com o Claude: eu defini problema, regras, limites e visual, e a maior parte do código foi escrita por ele.

## Licença

Código sob [MIT](LICENSE). As ilustrações em `src/arte` e as capturas de tela não entram nessa licença: [todos os direitos reservados](src/arte/LICENCA.md).
