import assert from 'node:assert/strict'
import test from 'node:test'
import { describeStream } from '../src/addon.js'
import { mergeDuplicates } from '../src/providers/index.js'
import { parseStremioId } from '../src/util/id.js'
import { matchesRequest } from '../src/util/match.js'
import { searchQuery } from '../src/util/query.js'
import { rankStreams } from '../src/util/rank.js'
import { decodeBencode } from '../src/util/scrape.js'
import { describeRelease, groupFromSlug } from '../src/util/release.js'
import { extractInfoHash, formatBytes, parseSize } from '../src/util/torrent.js'

test('describeRelease detects resolutions', () => {
  assert.equal(describeRelease('Movie.2010.2160p.WEB-DL').resolution, '2160p')
  assert.equal(describeRelease('Movie.2010.1080p.BluRay').resolution, '1080p')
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
  assert.equal(release.codec, 'H.264')
  assert.equal(release.channels, '5.1')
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

test('describeRelease normalizes codecs, HDR, audio and languages', () => {
  const remux = describeRelease(
    'Movie.2024.2160p.UHD.BluRay.REMUX.DV.HDR10.HEVC.TrueHD.7.1.Atmos-FGT',
  )
  assert.equal(remux.resolution, '2160p')
  assert.equal(remux.source, 'REMUX')
  assert.equal(remux.codec, 'H.265')
  assert.deepEqual(remux.hdr, ['DV', 'HDR10'])
  assert.equal(remux.audio, 'TrueHD Atmos')
  assert.equal(remux.channels, '7.1')
  assert.equal(remux.group, 'FGT')

  // Space-separated names, as TPB and LimeTorrents list them.
  const spaced = describeRelease('Show S01E01 1080p WEB DL DDP5 1 H 264-NTb')
  assert.equal(spaced.source, 'WEB-DL')
  assert.equal(spaced.codec, 'H.264')
  assert.equal(spaced.audio, 'DD+')
  assert.equal(spaced.channels, '5.1')

  const dual = describeRelease('Movie 2023 2160p BDRip Ita Eng x265 10bit-NAHOM')
  assert.deepEqual(dual.languages, ['🇺🇸', '🇮🇹'])
  assert.equal(dual.bitDepth, '10-bit')

  const subs = describeRelease('Movie.2023.1080p.WEB.H265.EngSubs-Grp')
  assert.deepEqual(subs.languages, [])
  assert.deepEqual(subs.subtitles, ['🇺🇸'])

  assert.equal(describeRelease('Show S01E01 REPACK 1080p HEV').codec, 'H.265')
  assert.equal(describeRelease('Show S01E01 A Shadow of the ...').resolution, 'Unknown')
  assert.equal(describeRelease('Show S01E01 XviD-AFG').resolution, 'SD')
})

test('describeRelease ignores site tags after the release group', () => {
  assert.equal(describeRelease('Show S01E01 1080p WEB H264-CAKES EZTV').group, 'CAKES')
  assert.equal(describeRelease('Show S01E01 720p WEB x265-MiNX[TGx]').group, 'MiNX')
  assert.equal(
    describeRelease('Show S01E01 2160p WEB-DL DDP5 1 HEVC-CMRG mkv EZTV').group,
    'CMRG',
  )
})

test('matchesRequest keeps only the requested movie or episode', () => {
  const bear = { type: 'series', title: 'The Bear', season: 3, episode: 1 }
  assert.ok(matchesRequest('The.Bear.S03E01.1080p.WEB.H264-Grp', bear))
  assert.ok(matchesRequest('www.SceneTime.com - The Bear S03E01 1080p', bear))
  assert.ok(matchesRequest('The Bear 2022 S03E01 720p', bear))
  assert.ok(!matchesRequest('The Great S03E01 The Bullet or the Bear', bear))
  assert.ok(!matchesRequest('The Bear S03E10 1080p', bear))
  assert.ok(!matchesRequest('The Bear S03E01-02 1080p', bear))
  assert.ok(!matchesRequest('The Bear S03E01E02 1080p', bear))

  const rings = {
    type: 'series',
    title: 'The Lord of the Rings: The Rings of Power',
    season: 1,
    episode: 1,
  }
  assert.ok(
    matchesRequest('The Lord Of The Rings - The Rings Of Power (2022) S01E01 (1080p)', rings),
  )

  const matrix = { type: 'movie', title: 'The Matrix', year: 1999 }
  assert.ok(matchesRequest('The.Matrix.1999.1080p.BluRay.x264', matrix))
  assert.ok(matchesRequest('The Matrix (1999) [1080p] [YTS.MX]', matrix))
  assert.ok(matchesRequest('The Matrix REMASTERED 1999 2160p', matrix))
  assert.ok(!matchesRequest('The Matrix Reloaded (2003) 1080p', matrix))
  assert.ok(!matchesRequest('The Matrix 1-4 Pack 1999-2021 1080p', matrix))
  assert.ok(!matchesRequest('The Matrix Resurrections 2021 1080p', matrix))
})

test('mergeDuplicates keeps the most informative name and best peer counts', () => {
  const hash = 'ABCDEF0123456789ABCDEF0123456789ABCDEF01'
  const [merged, ...rest] = mergeDuplicates([
    { title: 'Show S01E01 REPACK 1080p HEV', infoHash: hash, seeders: 5, provider: 'TPB' },
    {
      title: 'Show.S01E01.REPACK.1080p.HEVC.x265-MeGusta',
      infoHash: hash.toLowerCase(),
      seeders: 12,
      leechers: 3,
      size: 100,
      provider: 'EZTV',
    },
  ])
  assert.equal(rest.length, 0)
  assert.equal(merged.title, 'Show.S01E01.REPACK.1080p.HEVC.x265-MeGusta')
  assert.equal(merged.seeders, 12)
  assert.equal(merged.leechers, 3)
  assert.equal(merged.size, 100)
  assert.equal(merged.provider, 'TPB')
})

test('describeStream renders one line per known detail', () => {
  const title = 'Show.S01E01.1080p.BluRay.TrueHD.7.1.Atmos.HEVC.10bit-d3g'
  const text = describeStream(
    { title, seeders: 106, leechers: 4, size: 5046586573, provider: 'TPB' },
    describeRelease(title),
  )
  assert.equal(
    text,
    [
      '👤 106 seeders · 4 peers',
      '🎞️ H.265 · 10-bit',
      '🔊 TrueHD Atmos · 7.1',
      '💾 4.7 GB',
      '🏷️ d3g',
      '🔍 TPB',
    ].join('\n'),
  )
})

test('rankStreams favors YTS movies, healthy swarms, 1080p and H.264', () => {
  const candidate = (title, seeders, provider = 'TPB') => ({
    torrent: { title, seeders, provider, infoHash: title },
    release: describeRelease(title),
  })
  const order = (candidates, type) =>
    rankStreams(candidates, type).map(({ torrent }) => torrent.title)

  assert.deepEqual(
    order(
      [
        candidate('Movie.2023.2160p.BluRay.REMUX.HEVC-GHD', 300),
        candidate('Movie (2023) 720p bluray x264 AAC 2.0', 40, 'YTS'),
        candidate('Movie (2023) 1080p bluray x264 AAC 5.1', 90, 'YTS'),
        candidate('Movie (2023) 2160p bluray x265 AAC 5.1', 0, 'YTS'),
      ],
      'movie',
    ),
    [
      'Movie (2023) 1080p bluray x264 AAC 5.1',
      'Movie (2023) 720p bluray x264 AAC 2.0',
      'Movie.2023.2160p.BluRay.REMUX.HEVC-GHD',
      'Movie (2023) 2160p bluray x265 AAC 5.1',
    ],
  )

  assert.deepEqual(
    order(
      [
        candidate('Show S01E01 2160p WEB-DL DV HEVC-Grp', 500),
        candidate('Show S01E01 1080p WEB H265-Grp', 80),
        candidate('Show S01E01 1080p WEB H264-Grp', 60),
        candidate('Show S01E01 1080p WEB-DL H264-Dead', 1),
        candidate('Show S01E01 720p WEB H264-Grp', 200),
      ],
      'series',
    ),
    [
      'Show S01E01 1080p WEB H264-Grp',
      'Show S01E01 1080p WEB H265-Grp',
      'Show S01E01 720p WEB H264-Grp',
      'Show S01E01 2160p WEB-DL DV HEVC-Grp',
      'Show S01E01 1080p WEB-DL H264-Dead',
    ],
  )
})

test('decodeBencode reads a tracker scrape reply', () => {
  const hash = Buffer.from('ABCDEF0123456789ABCDEF0123456789ABCDEF01', 'hex')
  const reply = Buffer.concat([
    Buffer.from('d5:filesd20:'),
    hash,
    Buffer.from('d8:completei56e10:downloadedi843e10:incompletei11eeee'),
  ])
  const files = decodeBencode(reply).files
  const [key] = Object.keys(files)
  assert.equal(Buffer.from(key, 'latin1').toString('hex'), hash.toString('hex'))
  assert.deepEqual(files[key], { complete: 56, downloaded: 843, incomplete: 11 })
})

test('rankStreams lifts preferred release groups that are alive', () => {
  const candidate = (title, seeders) => ({
    torrent: { title, seeders, provider: 'TPB', infoHash: title },
    release: describeRelease(title),
  })
  const ranked = rankStreams(
    [
      candidate('Show S01E01 720p WEB h264-EDITH', 164),
      candidate('Show S01E01 1080p HEVC x265-MeGusta', 8),
      candidate('Show S01E01 1080p WEB H264-TheCuteness', 43),
      candidate('Show S01E01 720p HEVC x265-MeGusta', 1),
    ],
    'series',
  ).map(({ torrent }) => torrent.title)

  assert.deepEqual(ranked, [
    'Show S01E01 1080p WEB H264-TheCuteness',
    'Show S01E01 1080p HEVC x265-MeGusta',
    'Show S01E01 720p WEB h264-EDITH',
    'Show S01E01 720p HEVC x265-MeGusta',
  ])
})

test('searchQuery drops punctuation that breaks index searches', () => {
  assert.equal(
    searchQuery({ type: 'series', title: "X-Men '97", season: 1, episode: 1 }),
    'X Men 97 S01E01',
  )
  assert.equal(
    searchQuery({ type: 'movie', title: 'Spider-Man: No Way Home', year: 2021 }),
    'Spider Man No Way Home 2021',
  )
})
