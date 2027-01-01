# Zernio collection

The rules live in [`src/core/zernio.ts`](../../src/core/zernio.ts). The interface only fetches, calls the rules and saves.

## Identifiers

`zernio_id` on a metric row is the post id in Zernio analytics. `zernio_id` on a draft is the id of the post created in Zernio, which the metric row stores as `zernio_post_id`. The LinkedIn URN goes in `urn`. The internal id is the document id. When in doubt, the collector does not link a post to an existing row.

## Numbers

A missing or invalid field is never saved as zero, and zero never erases a larger stored number. A failed follower read is shown on screen and logged, and the last total stays.

## Connection health

Healthy (more than 14 days left), expiring (14 days or less), expired, or unknown (never checked, or older than 7 days). It is checked only while the dashboard is open. The token is never stored.

## API version

The dashboard uses API v1. According to Zernio's documentation, `https://mcp.zernio.com/mcp` starts serving v2 on 7 March 2027. **The migration has not been done or tested.** The tool map is in the [Portuguese version](../zernio.md#versão-da-api).

## Rollback

Keep the published HTML and a data export before publishing. To go back, publish the saved HTML to the same artifact. The new fields are ignored by the previous version, so no data needs migrating.
