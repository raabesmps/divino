[Versão em português](../migracao-v2.md)

# Pending work: migration to MCP v2

**Status: not started.** Only the daily per-post series uses the v2 shape, through the current connector. Approving E3 does not approve this work.

| Operation | Today (v1) | In v2 | Depends on |
| --- | --- | --- | --- |
| Post list and numbers | `analytics_get_analytics` | `get_post_metrics` or `list_posts` | Connector, code and capability |
| Followers | `accounts_get_follower_stats` | `get_account_metrics` | Connector, code and capability |
| Connection health | `accounts_get_account_health` (`call_tool`) | `getAccountHealth` via `call_operation` | Connector and capability |
| Media | `media_generate_upload_link`, `media_check_upload_status` | `create_media_upload_link`, `get_media_upload_link` | Connector, capability and write test |
| Create, edit, read and cancel a scheduled post | `posts_create_post`, `posts_update_post`, `posts_get_post`, `posts_delete_post` | `create_post`, `updatePost`, `get_post`, `delete_post` | Connector, capability and write test |
| Daily series | `metrics_get_post_metrics`, fallback `analytics_get_post_timeline` | `get_post_metrics` | Connector |
| Compatibility and v1 removal | Names in `src/core/zernio.ts` | Validate each response shape before removing v1 | All of the above |

The product owner changes the connector address and approves the publish with new capabilities; implementation then reads the v2 catalog, adapts, tests reads and only then enables writes. The v2 names come from the documentation and **have not been tested**; whether `call_tool` exists in v2 is also unconfirmed. Write tests never publish: use validation and, if approved, an undated draft deleted right after.

The docs say `https://mcp.zernio.com/mcp` starts serving v2 on **7 March 2027**. Texts disagree on whether v1 keeps working after that; treat it as the deadline.
