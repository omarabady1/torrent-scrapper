# Torrent Scraper — Stremio Addon

A Stremio addon that searches public torrent indexes and returns the results as
playable streams. It resolves the IMDB id Stremio gives it to a title via
Cinemeta, queries every enabled provider in parallel, then de-duplicates,
ranks and formats the torrents for Stremio.

## Providers

| Provider | Content | How it is read |
| --- | --- | --- |
| YTS | Movies | Official JSON API, looked up by IMDB id (with mirror fallback) |
| Knaben | Movies, series | JSON search API over cached TPB, 1337x, YTS, Nyaa and more listings; reachable from cloud hosts |
| The Pirate Bay | Movies, series | `apibay.org` JSON mirror |
| EZTV | Series | Official JSON API (IMDB id lookup) |
| 1337x | Movies, series | HTML search + torrent detail pages |
| LimeTorrents | Movies, series | HTML search (info hash in the download link) |
| Kickass | Movies, series | HTML search + torrent detail pages |
| Nyaa | Series (anime) | RSS feed with info hash, seeders and size |
| Torrents.csv | Movies, series | Plain JSON search API (no CDN challenge) |

A failing or blocked provider never breaks the response — its error is logged
and the remaining providers still return streams.

## Quick start

```bash
npm install
cp .env.example .env
npm start
```

The addon listens on `http://localhost:7000` and the manifest is at
`http://localhost:7000/manifest.json`. Opening the root URL shows an install
page with a copy button and a one-click `stremio://` link.

## Install in Stremio

1. Start the addon.
2. Open Stremio → **Addons** → **Community Addons** → **Install from URL**.
3. Paste `http://localhost:7000/manifest.json`.

The desktop app accepts plain `http://localhost`. Stremio Web and the mobile
apps require an HTTPS URL, so deploy the addon (Render, Railway, Fly.io, a VPS
behind Caddy/nginx, etc.) and use the public URL instead. `HOST=0.0.0.0` is
already the default so a container or LAN host works out of the box.

## Configuration

All settings are environment variables; see `.env.example`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `7000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address |
| `MAX_STREAMS` | `30` | Streams returned per request |
| `PREFERRED_GROUPS` | `MeGusta,TheCuteness` | Release groups ranked first when they have at least 2 seeders |
| `HEALTHY_SEEDERS` | `10` | Seeders a torrent needs to rank in the healthy group |
| `SCRAPE_TRACKERS` | opentrackr, open.tracker.cl | Comma-separated tracker scrape URLs for live seeder counts |
| `SCRAPE_TIMEOUT_MS` | `4000` | Timeout for each tracker scrape |
| `REQUEST_TIMEOUT_MS` | `10000` | Per HTTP request timeout |
| `SEARCH_TIMEOUT_MS` | `15000` | Budget for a single provider |
| `SEARCH_CACHE_TTL_MS` | `600000` | Search result cache lifetime |
| `CINEMETA_URL` | `https://v3-cinemeta.strem.io` | Metadata source |
| `YTS_URL` | `https://movies-api.accel.li` | YTS API base URL (falls back to mirrors) |
| `KNABEN_URL` | `https://api.knaben.org/v1` | Knaben search API |
| `APIBAY_URL` | `https://apibay.org` | Pirate Bay API base URL |
| `EZTV_URL` | `https://eztvx.to` | EZTV base URL |
| `X1337_URL` | `https://1337x.to` | 1337x base URL |
| `LIMETORRENTS_URL` | `https://www.limetorrents.lol` | LimeTorrents base URL |
| `KICKASS_URL` | `https://kickasstorrents.to` | Kickass base URL |
| `NYAA_URL` | `https://nyaa.si` | Nyaa base URL |
| `TORRENTS_CSV_URL` | `https://torrents-csv.com` | Torrents.csv base URL |

Sites move domains regularly. If a provider starts returning nothing, check its
log line and update the matching `*_URL` variable.

## Adding a provider

Each provider is a small object in `src/providers/`:

```js
export default {
  id: 'example',
  label: 'Example',
  types: ['movie'], // or ['movie', 'series']

  async search({ type, imdbId, title, year, season, episode }) {
    return [
      {
        title: 'Movie.2010.1080p.BluRay.x264',
        infoHash: 'ABCDEF0123456789ABCDEF0123456789ABCDEF01',
        seeders: 120,
        leechers: 4,
        size: 1610612736, // bytes, optional
      },
    ]
  },
}
```

Register it in the `providers` array in `src/providers/index.js`. The addon
handles de-duplication by info hash, quality detection, sorting and stream
formatting for you.

## How the stream handler works

1. Stremio requests `/stream/{type}/{id}.json`.
2. The id is parsed into an IMDB id plus season/episode (`tt0944947:2:5`).
3. Cinemeta resolves the title and year (cached for 24 h).
4. Every provider supporting the type is queried in parallel (cached for
   10 min).
5. Results from text searches are kept only when the name starts with the
   title and is followed by the right year (movies) or the exact episode
   (series), so "The Bear S03E01" no longer returns "The Great S03E01 ... the
   Bear". Season packs and multi-episode torrents are dropped.
6. Torrents are de-duplicated by info hash. When several indexes list the same
   torrent, the name that reveals the most details wins (The Pirate Bay cuts
   names at 64 characters), and the highest peer counts are kept.
7. Live seeder counts are fetched from public trackers (one HTTP scrape for
   all hashes), because index counts can be weeks old and a "dead" torrent
   never starts.
8. Streams are ranked by how likely they are to play well
   (`src/util/rank.js`): YTS releases first for movies, then preferred release
   groups (`PREFERRED_GROUPS`, MeGusta and TheCuteness by default), then healthy swarms,
   then 1080p over 720p over 2160p, then H.264 over H.265 (Dolby Vision-only
   and oversized files last), then seeders. The list is trimmed to
   `MAX_STREAMS`.
9. Each stream is laid out as a header with the resolution and source
   (`1080p · BluRay`), then one line per detail the name reveals:

   ```text
   👤 106 seeders · 4 peers
   🎞️ H.265 · DV · HDR10 · 10-bit
   🔊 TrueHD Atmos · 7.1 · 🇺🇸 🇮🇹
   💬 Multi
   💾 4.7 GB
   🏷️ d3g
   🔍 TPB
   ```

   Lines the name says nothing about are left out.

Release groups such as FLUX, PSA, MeGusta and TheCuteness are not separate
sites; they are tags at the end of a torrent name (`...1080p.WEB-DL.x265-PSA`).
The addon detects them from every provider's results and displays them, so they
appear whenever an indexer has that release.

Streams are returned as info hashes plus a tracker list, so Stremio uses its own
torrent engine (and any configured debrid service) to play them.

## Deploy to Vercel (free, no card)

Vercel auto-detects the Express entry point at `src/server.js` and runs the
whole addon as a single function on the free Hobby plan, which does not require
a credit card.

1. Push the repository to GitHub (commands are in the Render section below).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Vercel should select the **Express** framework preset automatically. If it
   does not, choose **Express** manually and keep the root directory as `./`.
4. Click **Deploy** — no build command or output directory is needed.
5. Your addon is at `https://<project>.vercel.app/manifest.json`.
6. Check the deployment and provider reachability at
   `https://<project>.vercel.app/debug?type=series&id=tt0944947:1:1`.

The `/debug` response lists every provider, whether it succeeded, how many
results it returned, and the error when it failed. The manifest version must
match the latest release (`1.3.0`); if it does not, Vercel is still serving an
old deployment.

Notes:

- The Hobby plan includes 1M function invocations, 100 GB transfer and 4 CPU
  hours per month. This addon is I/O bound, so it stays well inside that.
- Vercel's IPs are blocked by some indexes. 1337x commonly returns 403 there,
  and others may fail too; the addon treats a blocked index as a failed
  provider and ignores it. Knaben and Torrents.csv are plain JSON APIs that
  serve the same listings from their own servers, so they keep results coming.
  Use `/debug` to see which providers your deployment reaches.
- The in-memory cache may reset between cold starts, which only affects latency.
- `vercel.json` raises the function limit to 30 seconds so slow indexes do not
  cut off the whole response.

## Deploy to Render (free tier)

The repo ships a `render.yaml` Blueprint, so Render configures the service for
you.

1. Push this folder to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "feat: add Stremio torrent scraper addon"
   git remote add origin https://github.com/<you>/stremio-torrent-scraper.git
   git branch -M main
   git push -u origin main
   ```
2. Sign in at [render.com](https://render.com) with GitHub.
3. **New → Blueprint**, select the repository, and click **Apply**. Render
   reads `render.yaml` (Node runtime, `npm ci`, `npm start`, health check
   `/health`, free plan).
4. Wait for the first deploy, then copy the service URL, e.g.
   `https://stremio-torrent-scraper.onrender.com`.
5. Install it in Stremio with
   `https://stremio-torrent-scraper.onrender.com/manifest.json`.

If you prefer a manual service instead of a Blueprint, use **New → Web
Service** with build command `npm ci`, start command `npm start`, plan
**Free**, and health check path `/health`.

### Keep it awake

Free Render services sleep after about 15 minutes without traffic, and a cold
start can exceed Stremio's request timeout. Create a free monitor at
[UptimeRobot](https://uptimerobot.com) or [cron-job.org](https://cron-job.org)
that requests `https://<your-service>.onrender.com/health` every 5–10 minutes.
For guaranteed latency, upgrade the service to the paid always-on plan.

### Render notes

- Render injects `PORT`; the app already binds `0.0.0.0` and reads `PORT`.
- No persistent disk or database is required; caches are in memory and reset on
  redeploy or cold start.
- Cloud IPs are sometimes blocked by indexes. 1337x commonly returns 403 from
  Render, which the addon treats as a failed provider and ignores. YTS, The
  Pirate Bay, EZTV, LimeTorrents and Kickass generally work.

## Development

```bash
npm run dev   # restart on change
npm test      # unit tests for parsing and ranking helpers
```

## Notes and limitations

- Scraping HTML indexes is inherently brittle; 1337x in particular may block
  datacenter IPs or change its markup.
- The addon only returns torrent metadata. It does not host, proxy or store any
  content, and playback depends on peers being available.
- Use it only for content you are legally allowed to access in your
  jurisdiction.
