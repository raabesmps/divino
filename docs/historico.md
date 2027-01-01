[English version](en/historico.md)

# Histórico por publicação

Aba **Comparar** das Métricas. Regras em `src/core/historico.ts`, tela em `src/app/historico.js`.

## O que a fonte entrega

Conferido em 01/01/2027 com três posts reais, só em leitura:

- A operação `metrics_get_post_metrics` (formato da v2) atende pelo `call_tool` do conector atual. A série vem por dia e é **acumulada**.
- Há dias faltando no meio das séries.
- No post mais antigo testado, a série começa em 01/12/2026, embora ele seja de 13/11. Marcos anteriores ao começo da série não se recuperam.
- O fuso das datas não é documentado. Elas são tratadas como dias UTC.
- Envios não vêm. Cliques vieram sempre zero nos posts conferidos.

## Snapshots

D+1, D+7 e D+28 são o valor do dia `data de publicação (America/Sao_Paulo) + n`. Só consolidam com esse dia encerrado em UTC e presente na série. D+1 não são 24 horas exatas. Acumulado é a leitura mais recente, que fica na linha de métricas.

Um dia ausente não é substituído pelo vizinho, pela leitura atual nem por zero.

## Esquema

Coleção `historico`, um documento por post, com o mesmo id da linha de métricas:

| Campo | Conteúdo |
| --- | --- |
| `versao`, `post_id` | Versão do esquema e id interno |
| `fontes` | `zernio_id` e `rascunho_id` |
| `publicado_em` | Data e hora locais |
| `serie` | Dia → nove valores, na ordem de `METRICAS_SERIE`, até 35 dias |
| `snapshots` | `d1`, `d7`, `d28`: referência, leitura, fonte, versão da API, métricas, qualidade, fronteira |
| `revisoes` | Correções posteriores: marco, quando, valores e API |
| `cobre_desde`, `lido_em` | Primeiro dia da fonte e última leitura |

`config/coleta_historico` guarda a última coleta: quando, quantos gravados, fila e erros por post.

O original de um snapshot nunca é reescrito. Se a fonte mudar o valor de um dia já consolidado, entra uma revisão. Duas abas não se sobrescrevem: cada gravação pega uma trava curta no documento e relê antes.

## Coleta

Dentro da sincronização normal, até 10 posts por vez, só os que têm marco vencido. Um marco que a série não trouxe é procurado por 7 dias. Limite de chamadas ou conexão expirada interrompem a rodada. Não há tarefa agendada: como a série é diária e fica na fonte, o painel recupera o que venceu enquanto esteve fechado.

## Distribuição

| Classe | Quando |
| --- | --- |
| Orgânico | "Confirmação de impulsionamento" = não impulsionado |
| Misto | Impulsionado; os números agregados incluem o pago |
| Pago | Só existe como anúncio |
| Desconhecido | Sem confirmação, inclusive quando o campo antigo diz "não", que é o padrão do formulário |

Métricas de anúncio ficam em campos próprios e nunca são somadas nem subtraídas do agregado.

## Indicadores

Interações = reações + comentários + compartilhamentos + salvamentos (sem envios). Cada taxa usa o seu denominador; ausente ou zero é "indisponível". Custo por clique pago = gasto ÷ cliques do anúncio. "Baixar resumo" entrega a estrutura para análise: elegíveis, medidos, medianas por categoria e formato separadas por distribuição, e limitações. Grupo com menos de 5 posts é marcado como amostra pequena.

A fórmula de engajamento da aba Posts continua incluindo envios; as duas não são comparáveis quando há envios anotados.

## Rollback

Republicar a versão anterior do artefato. A coleção `historico` fica no banco e é ignorada pela versão antiga; os campos novos das linhas de métricas também.
