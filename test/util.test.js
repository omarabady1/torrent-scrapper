import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStremioId } from '../src/util/id.js'
import { describeRelease, groupFromSlug } from '../src/util/release.js'
import { extractInfoHash, formatBytes, parseSize } from '../src/util/torrent.js'

test('describeRelease ranks resolutions and releases', () => {
  assert.equal(describeRelease('Movie.2010.2160p.WEB-DL').resolution, '2160p')
  assert.equal(describeRelease('Movie.2010.1080p.BluRay').rank, 4)
  assert.equal(describeRelease('Movie.2010.720p.WEBRip').resolution, '720p')
  assert.equal(describeRelease('Movie.2010.HDCAM').resolution, 'CAM')
  assert.equal(describeRelease('Movie.2010.DVDRip').resolution, 'SD')
  // UHD is a source here, not a resolution: the explicit 1080p wins.
  assert.equal(
    describeRelease('Movie.2010.1080p.UHD.BluRay').resolution,
    '1080p',
  )
  assert.equal(describeRelease('Movie.2010.4K.HDR').resolution, '2160p')
})

test('describeRelease surfaces codec, source and release group', () => {
  const release = describeRelease(
    'Show.S01E01.1080p.WEB-DL.DDP5.1.H.264-FLUX',
  )
  assert.equal(release.resolution, '1080p')
  assert.equal(release.source, 'WEB-DL')
  assert.equal(release.codec, 'x264')
  assert.equal(release.audio, 'DD+')
  assert.equal(release.group, 'FLUX')

  assert.equal(
    describeRelease('Movie.2024.2160p.UHD.BluRay.x265-TERMiNAL.mkv').group,
    'TERMiNAL',
  )
  assert.equal(
    describeRelease('Movie.2024.720p.BluRay.x264-PSA.mp4').group,
    'PSA',
  )
  assert.equal(
    describeRelease('Show.S02E03.1080p.AMZN.WEB-DL.DDP5.1.x264-MeGusta').group,
    'MeGusta',
  )
  assert.equal(
    describeRelease('Show.S01E01.1080p.WEBRip.x264-TheCuteness').group,
    'TheCuteness',
  )
})

test('describeRelease does not mistake formats for a release group', () => {
  assert.equal(describeRelease('Movie.2010.1080p.BluRay.x264').group, undefined)
  assert.equal(describeRelease('Movie.2010.1080p.WEB-DL.DDP5.1.H.264').group, undefined)
  assert.equal(describeRelease('Movie.2010.1080p.x265').group, undefined)
})

test('describeRelease falls back to a group hint from truncated listings', () => {
  assert.equal(
    describeRelease('Show S02E01 2160p WEB DL DDP5 1 H 265 FLUX', 'FLUX')
      .group,
    'FLUX',
  )
  assert.equal(
    groupFromSlug('/Show-S02E01-2160p-WEB-DL-H-265-FLUX-torrent-18922497.html'),
    'FLUX',
  )
  assert.equal(
    groupFromSlug('/Show-S02E01-2160p-WEB-DL-H-265-torrent-18922497.html'),
    undefined,
  )
  assert.equal(
    groupFromSlug('/Movie-2025-2160p-TrueHD-Atmo-torrent-123.html'),
    undefined,
  )
  assert.equal(
    groupFromSlug('/Movie-2025-2160p-TrueHD7-torrent-123.html'),
    undefined,
  )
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
