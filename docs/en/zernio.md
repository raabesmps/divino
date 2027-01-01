# Zernio collection

The rules live in [`src/core/zernio.ts`](../../src/core/zernio.ts). The interface only fetches, calls the rules and saves.

## Identifiers

`zernio_id` on a metric row is the post id in Zernio analytics. `zernio_id` on a draft is the id of the post created in Zernio (`latePostId`), which the metric row stores as `zernio_post_id`. Each id is only compared with its own kind. With more than one candidate, contradicting ids or two posts claiming one record or storage key, or LinkedIn URNs of the same type that disagree, nothing is saved and the post is listed for manual review. A post with no stable identifier is not saved. Matching by date needs a complete list.

## Numbers

Missing or malformed values never become zero. A zero replaces a number only when the post is synced. Impressions and reach can go down (platform retention and revisions) and lower values are accepted; only a drop straight to zero is treated as suspicious for them. Any other suspicious value keeps the last number and is recorded in `zernio_suspeito`. A typed follower count confirmed by Zernio gets `fonte: "zernio"` and keeps the typed value.

## Connection health

Healthy (more than 14 days left), expiring (14 days or less), expired, or unknown (never checked, or older than 7 days). It is checked only while the dashboard is open. The token is never stored.

## API version

The dashboard uses API v1. According to Zernio's documentation, `https://mcp.zernio.com/mcp` starts serving v2 on 7 March 2027. **The migration has not been done or tested.** The tool map is in the [Portuguese version](../zernio.md#versão-da-api).

## Rollback

Keep the published HTML and a data export before publishing. To go back, publish the saved HTML to the same artifact. The new fields are ignored by the previous version, so no data needs migrating.

Only the daily series per post uses a v2 operation (`metrics_get_post_metrics`) through the current connector; the full migration is still pending. See [historico.md](historico.md). Pending work: [migracao-v2.md](migracao-v2.md).
