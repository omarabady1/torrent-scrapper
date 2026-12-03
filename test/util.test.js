import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStremioId } from '../src/util/id.js'
import { detectQuality } from '../src/util/quality.js'
import { extractInfoHash, formatBytes, parseSize } from '../src/util/torrent.js'

test('detectQuality ranks resolutions and releases', () => {
  assert.equal(detectQuality('Movie.2010.2160p.WEB-DL').label, '2160p')
  assert.equal(detectQuality('Movie.2010.1080p.BluRay').rank, 4)
  assert.equal(detectQuality('Movie.2010.720p.WEBRip').label, '720p')
  assert.equal(detectQuality('Movie.2010.HDCAM').label, 'CAM')
  assert.equal(detectQuality('Movie.2010.DVDRip').label, 'SD')
  // UHD is a source here, not a resolution: the explicit 1080p wins.
  assert.equal(detectQuality('Movie.2010.1080p.UHD.BluRay').label, '1080p')
  assert.equal(detectQuality('Movie.2010.4K.HDR').label, '2160p')
})

test('parseSize converts human readable sizes', () => {
  assert.equal(parseSize('1.5 GB'), 1610612736)
  assert.equal(parseSize('700 MB'), 734003200)
  assert.equal(parseSize('n/a'), undefined)
})

test('formatBytes renders sizes', () => {
  assert.equal(formatBytes(1610612736), '1.5 GB')
  assert.equal(formatBytes(0), 'Unknown size')
})

test('extractInfoHash reads magnets and bare hashes', () => {
  const hash = 'ABCDEF0123456789ABCDEF0123456789ABCDEF01'
  assert.equal(extractInfoHash(`magnet:?xt=urn:btih:${hash}&dn=x`), hash)
  assert.equal(extractInfoHash(hash), hash)
  assert.equal(extractInfoHash('not-a-hash'), undefined)
})

test('parseStremioId splits movie and series ids', () => {
  assert.deepEqual(parseStremioId('movie', 'tt0133093'), { imdbId: 'tt0133093' })
  assert.deepEqual(parseStremioId('series', 'tt0944947:2:5'), {
    imdbId: 'tt0944947',
    season: 2,
    episode: 5,
  })
})
