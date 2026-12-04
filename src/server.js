import 'dotenv/config'
import express from 'express'
import sdk from 'stremio-addon-sdk'
import { builder, manifest } from './addon.js'
import { renderLandingPage } from './landing.js'
import { resolveMeta } from './meta.js'
import { diagnoseProviders } from './providers/index.js'
import { parseStremioId } from './util/id.js'

const { getRouter } = sdk

const port = Number(process.env.PORT) || 7000
const host = process.env.HOST || '0.0.0.0'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', '*')
  next()
})

app.get('/health', (req, res) => {
  res.json({ ok: true, version: manifest.version })
})

app.get('/debug', async (req, res) => {
  const type = req.query.type === 'series' ? 'series' : 'movie'
  const id = String(
    req.query.id || (type === 'series' ? 'tt0944947:1:1' : 'tt0133093'),
  )
  const { imdbId, season, episode } = parseStremioId(type, id)

  if (!imdbId) {
    res.status(400).json({ error: 'Invalid IMDB id' })
    return
  }

  try {
    const meta = await resolveMeta(type, imdbId)
    if (!meta) {
      res.status(404).json({ error: 'Metadata not found' })
      return
    }

    const results = await diagnoseProviders({
      type,
      imdbId,
      title: meta.name,
      year: meta.year,
      season,
      episode,
    })

    res.json({
      version: manifest.version,
      type,
      id,
      title: meta.name,
      providers: results,
    })
  } catch (error) {
    res.status(500).json({ error: String(error?.message ?? error) })
  }
})

app.get('/', (req, res) => {
  const manifestUrl = `${req.protocol}://${req.get('host')}/manifest.json`
  res.type('html').send(renderLandingPage(manifest, manifestUrl))
})

app.use(getRouter(builder.getInterface()))

export default app

// Vercel imports this module and serves the default export as a function.
// Bind a port only for standalone hosts (local, Docker, Render, VPS).
if (!process.env.VERCEL) {
  app.listen(port, host, () => {
    console.log(`Torrent Scraper addon listening on http://localhost:${port}`)
    console.log(`Install URL: http://localhost:${port}/manifest.json`)
  })
}
