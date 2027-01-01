# Operação editorial (E4)

[English](en/editorial-operation.md)

Planejamento, produção, aprovação e acompanhamento dentro das telas que já existiam. Regras em
[`src/core/editorial.ts`](../src/core/editorial.ts), telas em [`src/app/editorial.js`](../src/app/editorial.js).

## Onde fica

| Tela | O que faz |
|---|---|
| Pauta · Calendário | Semana e mês, agora com pautas planejadas (◇), experimentos (⚗), marcos (★) e canceladas (✕) |
| Pauta · Ano | Os 12 meses, com filtros por status, pilar, canal e experimento |
| Pauta · Produção | O que está pendente, por etapa, com os materiais que faltam |
| Pauta · Experimentos | Vários experimentos e o plano mensal, revisável |
| Radar · Banco de ideias | Ideias com identificador, pilar, formato, canal, prioridade e data sugerida |
| Editor do post | Etapa, pilar, série, horário planejado, materiais, adiar e cancelar |

## Etapas e aprovação

Ideia → Selecionada → Em produção → Revisão técnica → Produção visual → Aguardando aprovação →
Aprovada → Agendada → Publicada, mais Adiada e Cancelada (as duas pedem motivo).

- Os estados gravados continuam os mesmos (`rascunho`, `aprovado`, `agendado`, `publicado`,
  `descartado`). As etapas antes da aprovação são um campo a mais (`etapa`).
- Nenhuma mudança de etapa aprova, agenda ou publica. Isso só acontece nos botões do post.
- Post agendado não se adia nem se cancela por aqui: primeiro se cancela o agendamento.
- Mudar o texto, o primeiro comentário ou os textos do Medium e do dev.to depois de aprovar devolve o
  post para rascunho. Num post já agendado valem o texto e o comentário do LinkedIn.
- A ideia que virou rascunho segue a etapa do rascunho: não há dois controles para a mesma coisa.

Planejar não é agendar. O que foi agendado direto no Zernio, sem post no painel, aparece como
**agendamento externo** (↗), com data, horário, origem e identificador. É leitura: nada é criado nem
alterado a partir dele. Se a consulta falhar, o calendário avisa que não conferiu.

## Materiais

Versões em português e inglês, primeiro comentário, links e numeração são conferidos no próprio post.
Capa, GIF, diagramas, imagens, descrição acessível, fontes e revisões são marcados por quem revisou.
Cada categoria tem os seus obrigatórios (configurável):

- Mini-aulas: GIF **ou** diagrama didático, e descrição acessível.
- Artigos técnicos: capa, imagens **ou** diagramas internos, e textos alternativos.
- Conteúdo com versão em inglês: imagem com texto no idioma de cada versão.

Um obrigatório só é dispensado com justificativa escrita. Post que já estava agendado ou publicado sem
marcação não é cobrado depois. Com pendência, o post aparece como incompleto; a aprovação não é
bloqueada, mas avisa o que falta.

## Experimentos

O experimento das publicações espontâneas é mostrado a partir de `config/experimento`, sem migração e
sem resultado preenchido. Os números usam a mesma idade (D+7, do histórico da E3), separam orgânico,
pago, misto e desconhecido e só mostram mediana com 5 posts medidos ou mais. Diferença observada não é
causa.

As linhas de métricas são ligadas pelo `rascunho_id`; sem ele, pelo id do post criado no Zernio
(`zernio_post_id`) ou pelo número do LinkedIn. Identificação em conflito fica de fora e é contada.

## Dados

| Onde | O que muda |
|---|---|
| `experimentos` (coleção nova) | Um documento por experimento |
| `config/editorial` (novo) | Pilares, séries, semana, plano e materiais obrigatórios, só depois de salvos |
| `ideias`, `topicos` | Campos opcionais: `codigo`, `pilar`, `etapa`, `prioridade`, `dia_sugerido`… |
| `rascunhos` | Campos opcionais: `etapa`, `pilar`, `serie`, `hora_planejada`, `materiais`, `adiado`, `cancelamento`, `historico_editorial` |

Nada é migrado nem reescrito: documento sem esses campos funciona como antes. O contrato de importação
do Muse não mudou.

## Banco de ideias inicial

`prepararImportacao()` recebe uma lista, ignora o que já existe (por identificador ou título) e não
grava nada sozinha. A carga do banco inicial fica para a E6.

## Voltar atrás

1. Republicar a versão anterior do artefato (a da E3).
2. Os campos e a coleção novos são ignorados pelo painel antigo; não precisa apagar nada.
3. Um post cancelado pela E4 fica como `descartado` e pode ser recuperado como sempre.

Atenção: o painel antigo não inclui a coleção `experimentos` no backup. Baixe um backup antes de voltar.
