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

D+1, D+7 e D+28 são o valor do dia `data de publicação (America/Sao_Paulo) + n`. Só consolidam com esse dia encerrado em UTC e presente na série. Acumulado é a leitura mais recente, que fica na linha de métricas.

Um dia ausente não é substituído pelo vizinho, pela leitura atual nem por zero.

## Datas e fuso

A hipótese é que as datas da série sejam UTC; o Zernio não confirma. D+1 é o total do dia seguinte à publicação, **não uma medição de 24 horas**: sob essa hipótese, cobre no máximo de cerca de 21 a 45 horas após a publicação, conforme o horário. Posts publicados a partir das 20h de São Paulo aparecem marcados como perto da virada do dia, na tela e no resumo.

## Revisões

O original de um snapshot e de um dia da série nunca é reescrito. Quando a fonte muda ou completa um valor:

- o snapshot ganha uma entrada em `revisoes`; o valor vigente passa a ter a qualidade recalculada, com a API e a data da revisão;
- o dia ganha uma entrada em `correcoes`; o gráfico diário mostra o valor vigente e o capturado, o mesmo dos indicadores;
- zero impressões depois de um número é tratado como leitura suspeita e ignorado.

## Esquema

Coleção `historico`, um documento por post, com o mesmo id da linha de métricas:

| Campo | Conteúdo |
| --- | --- |
| `versao`, `post_id` | Versão do esquema e id interno |
| `fontes` | `zernio_id` e `rascunho_id` |
| `publicado_em` | Data e hora locais |
| `serie`, `correcoes` | Dia → nove valores capturados (até 35 dias), e as correções posteriores |
| `snapshots`, `revisoes` | `d1`, `d7`, `d28` como capturados, e as revisões |
| `cobre_desde`, `lido_em` | Primeiro dia da fonte e última leitura |

`config/coleta_historico` guarda a última coleta: quando, gravados, sem mudança, disputas, bloqueio, fila e erros por post.

## Trava

Nada é gravado sem a trava do documento (`ref.acquire`, 30 s). O painel pega a trava, relê, junta, renova a trava e grava. Desfechos:

| Desfecho | O que acontece |
| --- | --- |
| Gravado | Documento salvo |
| Sem mudança | Nada a gravar |
| Disputa | Outra aba tem a trava, ou a operação demorou demais: fica para a próxima |
| Trava indisponível | A coleta de histórico para, sem consultar o restante, e o bloqueio aparece na tela |
| Erro | Inclusive leitura vinda do cache e falha ao gravar |

Conferido em 01/01/2027 no ambiente real do Claude, em artefato de teste separado, com banco próprio e o mesmo contrato de execução (0.2.99) e a mesma regra de acesso do painel (só admin):

- o `acquire` existe, e não cria o documento;
- segunda pessoa (`holder`) é recusada enquanto a trava vale; a mesma renova;
- a trava continua valendo depois de um `set` e depois de um `set` que falha, e o documento não muda na falha;
- depois de vencer, outra pega;
- em seis disputas simultâneas, só um lado conseguiu em cada uma;
- entre duas abas (contrato 0.2.114), a segunda foi recusada durante a trava e atendida depois de vencer.

Limites: a trava é **cooperativa** (um `set` sem pedir a trava é aceito) e não há transação. Ela protege as abas do painel entre si. As disputas simultâneas foram numa mesma aba.

## Coleta

Dentro da sincronização normal, até 10 posts por vez:

1. posts com marco vencido; um marco que a série não trouxe é procurado por 7 dias;
2. **uma releitura final** por post, na primeira sincronização depois de 35 dias da publicação, para pegar marcos atrasados e correções.

Depois disso o painel não procura mais sozinho. No detalhe do post, **Reconsultar no Zernio** faz uma consulta, em qualquer data. Limite de chamadas ou conexão expirada interrompem a rodada. Não há tarefa agendada.

## Distribuição e anúncio

| Classe | Quando |
| --- | --- |
| Orgânico | "Confirmação de impulsionamento" = não impulsionado |
| Misto | Impulsionado; os números agregados incluem o pago |
| Pago | Declarado à mão como "só anúncio" |
| Desconhecido | Sem confirmação, inclusive quando o campo antigo diz "não", que é o padrão do formulário |

Declarar "só anúncio" não transforma o agregado em métrica de anúncio. CTR e custo por clique pago só usam `gasto`, `ads_impressoes` e `ads_cliques`, e só com **Origem dos números do anúncio** preenchida. Sem isso, a tela e o resumo dizem que faltam dados.

## Indicadores e amostra

Interações = reações + comentários + compartilhamentos + salvamentos (sem envios). Cada taxa usa o seu denominador; ausente ou zero é "indisponível". Mediana só aparece com **cinco valores do próprio indicador**, e o resumo informa o `n` de cada um. Orgânico, misto e desconhecido são calculados à parte, e só o orgânico vale como desempenho orgânico. Posts de anúncio ficam fora das medianas do agregado.

A fórmula de engajamento da aba Posts continua incluindo envios; as duas não são comparáveis quando há envios anotados.

## Primeira sincronização depois de publicar

1. Gerar um backup pelo painel e guardar o número de linhas de métricas, rascunhos, execuções e seguidores.
2. Publicar (só com homologação e autorização) e abrir uma única aba.
3. Clicar uma vez em **Atualizar do Zernio** e esperar.
4. Em Comparar, conferir o rodapé: gravados, erros, fila, e que não há bloqueio.
5. Conferir três posts contra o Zernio, só em leitura: um recente, um com D+7 e o mais antigo (que deve aparecer sem cobertura).
6. Repetir enquanto houver fila. Pela contagem de 01/01/2027, cerca de três rodadas.
7. Gerar outro backup e comparar: nada em métricas, rascunhos ou execuções pode ter sumido.

Parar se aparecer bloqueio da trava, erro repetido ou número divergente.

## Rollback

Republicar a versão anterior do artefato (`1798824294-6dea`). A coleção `historico` fica no banco e é ignorada por ela. Os campos novos das linhas de métricas também são ignorados, e o formulário antigo os preserva. Se for preciso apagar a coleção, é uma ação separada, com autorização.
