# MotoTrack Sync Worker (Cloudflare Workers + D1 + R2)

Personal, zero-OAuth, iframe-safe offline-first sync API for **MotoTrack 2.0** (works identically on your phone PWA and inside `ep3-s2k-dash`'s Android WebView `<iframe>` on your Kenwood DMX7706S).

## 5-Minute Setup

```powershell
cd sync-worker
npm install
npx wrangler login
npx wrangler d1 create mototrack-sync
```

Copy the returned `database_id` into `sync-worker/wrangler.jsonc`, then:

```powershell
npx wrangler d1 execute mototrack-sync --remote --file=schema.sql
npx wrangler r2 bucket create mototrack-receipts
npx wrangler secret put SYNC_KEY
npx wrangler deploy
```

> Pick a long random string for `SYNC_KEY` (e.g., 32+ characters from a password manager).

## Pair Phone + CarlinKit AI Box

1. Open **MotoTrack → Settings → Cloud Sync** on your phone.
2. Paste your deployed Worker URL (e.g. `https://mototrack-sync.<your-subdomain>.workers.dev`) and your `SYNC_KEY`.
3. Tap **Test & Save**.
4. Tap **Pairing Link** to copy a fragment-only pairing link (`#/settings?syncUrl=...&syncKey=...`) and open it once on the CarlinKit AI Box (or enter the URL + key manually).
