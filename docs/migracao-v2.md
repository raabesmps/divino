[English version](en/migracao-v2.md)

# Frente pendente: migração para o MCP v2

**Estado: não iniciada.** Só a série diária por post usa o formato v2, pelo conector atual. A aprovação da E3 não aprova esta frente.

| Operação | Hoje (v1) | Na v2 | Depende de |
| --- | --- | --- | --- |
| Lista de publicações e números | `analytics_get_analytics` | `get_post_metrics` ou `list_posts` | Conector, código e capacidade |
| Seguidores | `accounts_get_follower_stats` | `get_account_metrics` | Conector, código e capacidade |
| Saúde da conexão | `accounts_get_account_health` (`call_tool`) | `getAccountHealth` por `call_operation` | Conector e capacidade |
| Mídia | `media_generate_upload_link`, `media_check_upload_status` | `create_media_upload_link`, `get_media_upload_link` | Conector, capacidade e teste de escrita |
| Criar, editar, consultar e cancelar agendamento | `posts_create_post`, `posts_update_post`, `posts_get_post`, `posts_delete_post` | `create_post`, `updatePost`, `get_post`, `delete_post` | Conector, capacidade e teste de escrita |
| Série diária | `metrics_get_post_metrics`, reserva `analytics_get_post_timeline` | `get_post_metrics` | Conector |
| Compatibilidade e desativação da v1 | Nomes em `src/core/zernio.ts` | Validar cada formato de resposta antes de remover a v1 | Tudo acima |

## O que depende de quem

- **Product Owner:** trocar o endereço do conector (ou conectar `https://mcp.zernio.com/v2/mcp`), autorizar a publicação com as novas capacidades e acompanhar o teste de escrita.
- **Implementação:** ler o catálogo da v2 com o conector já trocado, adaptar nomes e formatos, testar leituras, depois ligar as escritas.

Os nomes da coluna v2 vêm da documentação e **não foram testados**. Também falta confirmar se o `call_tool` existe na v2.

## Testes de escrita

Sem publicação real. Usar validação (`validate_post_job`) e, se a Product Owner aprovar, um rascunho sem data, apagado em seguida.

## Prazo

A documentação diz que `https://mcp.zernio.com/mcp` passa a servir a v2 em **07/03/2027**. Há textos divergentes sobre a v1 depois disso (um diz que o suporte termina, outro que ela continua disponível). Tratar 07/03/2027 como prazo.
