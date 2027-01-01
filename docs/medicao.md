# Medição

[English](en/measurement.md)

O que já tem prova e o que ainda não tem. Atualizado em 30/12/2026.

| Pergunta | Como é medido | Estado |
| --- | --- | --- |
| As regras funcionam? | `npm test` | 158 testes passando |
| A tela abre sem erro, nas duas línguas, no computador e no celular? | `npm run test:tela` | 33 testes passando |
| A Muricy entende os pedidos? | `npm run avaliar`, 24 casos | **Ainda não rodou contra um modelo** |
| Quanto cada agente trabalha por semana? | Início e fim de cada execução, em [`tempo.ts`](../src/core/tempo.ts) | Medindo desde 30/12/2026 |
| Quanto custa por mês? | Tokens por execução | **Sem medição.** O piloto falhou em 30/12/2026: a tarefa agendada não tem acesso à contagem de tokens |
| Economiza tempo? | Protocolo abaixo | **Ainda não medido** |

## Protocolo: tempo de organizar a semana

1. **Antes.** Duas semanas montando a agenda à mão. Anotar minutos e quantos choques passaram.
2. **Depois.** Duas semanas pela Muricy, com as mesmas anotações, contando o tempo de revisar.
3. Comparar as medianas e publicar também o que piorou.

Com uma pessoa e quatro semanas, o resultado conta a minha experiência. Não prova que vale para todo mundo.

## Como ler a avaliação

- Rodar pelo menos 3 vezes (`VEZES=3`), porque a resposta do modelo varia.
- Publicar modelo, data, acertos por tema e casos que falharam.
- O painel usa o modelo padrão do ambiente do Claude, que pode ser diferente do escolhido na avaliação.
