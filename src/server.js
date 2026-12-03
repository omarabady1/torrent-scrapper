import 'dotenv/config'
import express from 'express'
import sdk from 'stremio-addon-sdk'
import { builder, manifest } from './addon.js'
import { renderLandingPage } from './landing.js'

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
  res.json({ ok: true })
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
