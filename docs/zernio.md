# Coleta do Zernio

As regras ficam em [`src/core/zernio.ts`](../src/core/zernio.ts). A tela só busca, chama as regras e grava.

## Identificadores

| Nome na métrica | O que é | No rascunho |
|---|---|---|
| id do documento | id interno do Divino | `rascunho_id` aponta para o rascunho |
| `zernio_id` | id do post **no analytics** do Zernio | `zernio_id` é outra coisa: o id do post **criado** no Zernio |
| `zernio_post_id` | o id do post criado no Zernio | é o mesmo valor do `zernio_id` do rascunho |
| `urn` | URN do LinkedIn | está dentro de `url_publicado` |

O nome `zernio_id` foi mantido nas duas coleções para não reescrever registros antigos. `zernio_post_id` e `urn` são preenchidos quando a linha é criada ou muda de número.

Cada id só é comparado com o do mesmo tipo. O `zernio_id` do rascunho é comparado com o `latePostId` do post, e só com o `_id` quando o post não traz `latePostId`.

Na dúvida, a coleta não grava o post e avisa para conferir à mão:

- mais de um rascunho ou mais de uma linha candidata;
- ids que se contradizem;
- dois posts disputando o mesmo registro;
- endereços do LinkedIn do mesmo tipo (share, activity ou ugcPost) com números diferentes;
- duas chaves de gravação iguais.

Post sem `_id`, `latePostId` e número do LinkedIn não é salvo. A ligação pela data só vale com a lista completa, um post e uma linha sem vínculo no dia. Se sobrar uma linha sem vínculo no dia, a linha nova ganha a marca "conferir".

## Números

| O que veio | O que acontece |
|---|---|
| campo ausente | nada muda |
| em branco, lista, objeto ou negativo | nada muda; se não era vazio, fica anotado como suspeito |
| zero com o post sincronizado | substitui o número anterior. Em impressões e alcance, que podem diminuir por retenção ou revisão da plataforma, só a ida direta a zero é tratada como suspeita |
| zero sem confirmação sobre número maior | mantém o número e anota o campo em `zernio_suspeito` |
| zero de post não sincronizado em campo vazio | não é gravado e fica anotado |

Linha anotada como suspeita aparece com a marca "conferir". Post sem impressões e sem linha só entra quando o Zernio informa que já o leu.

Nos seguidores, o número anotado à mão que o Zernio confirma passa a ter `fonte: "zernio"`; o anotado fica em `manual` e o dia continua sendo o id do documento. Falha de leitura aparece na tela e no registro, e o último total continua salvo.

## Saúde da conexão

| Estado | Quando |
|---|---|
| saudável | vence em mais de 14 dias |
| expirando | vence em até 14 dias |
| expirada | venceu, ou o Zernio diz que o token não vale |
| desconhecida | nunca conferida, ou conferida há mais de 7 dias |

A consulta acontece junto com a coleta, então só com o painel aberto. Ficam salvos a validade e a data da conferência, nunca o token.

## Versão da API

O painel usa a API v1. Pela documentação do Zernio, o endereço `https://mcp.zernio.com/mcp` passa a servir a v2 em 07/03/2027; `https://mcp.zernio.com/v2/mcp` já existe. **A migração completa não foi feita.** Só a série diária por post usa uma operação da v2 (`metrics_get_post_metrics`), pelo `call_tool` do conector atual, com a leitura `analytics_get_post_timeline` como reserva; ver [historico.md](historico.md). Frente pendente: [migracao-v2.md](migracao-v2.md).

| v1, em uso | v2, pela documentação |
|---|---|
| `analytics_get_analytics` | `get_post_metrics` |
| `accounts_get_follower_stats` | `get_account_metrics` |
| `media_generate_upload_link` | `create_media_upload_link` |
| `media_check_upload_status` | `get_media_upload_link` |
| `accounts_get_account_health` | `getAccountHealth`, por `call_operation` |
| `analytics_sync_external_posts` | `createExternalPostsSync`, por `call_operation` |
| `posts_create_post` | `create_post` |
| `posts_update_post` | `updatePost`, por `call_operation` |
| `posts_delete_post` | `delete_post` |
| `posts_get_post` | `get_post` |
| `posts_list_posts` (só leitura, agendados) | `list_posts` |
| `call_tool` | `call_operation` |

Diferenças que a migração precisa tratar:

- `_id` vira `id`, e a paginação passa de `page` para `cursor`.
- As linhas de métricas têm `externalPostId`, `postId`, `platformPostId`, `lastSyncedAt` e `syncStatus`. O formato de `metrics` foi conferido na série diária (`normalizarSerie`); a lista de posts continua lida pela v1.
- Chaves de idempotência não valem entre versões: um envio incerto deve ser repetido na mesma versão.
- `publishNow` passa a responder com um trabalho em andamento. O painel só agenda, não publica na hora.

Se as ferramentas sumirem antes da migração, o painel diz isso na tela em vez de mostrar sucesso.

## Como voltar atrás

1. Antes de publicar, baixar o arquivo de cópia em Saúde do Divino e guardar o HTML publicado.
2. Para voltar, publicar o HTML guardado no mesmo artefato, com as mesmas permissões.
3. Os campos novos (`zernio_post_id`, `urn`, `zernio_suspeito`, `zernio_conferir`, `conferido` e `config/zernio_saude`) são ignorados pela versão anterior. Nenhum registro precisa ser migrado de volta.
4. No Git, reverter o commit de integração do PR.
