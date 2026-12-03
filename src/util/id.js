/**
 * Splits a Stremio content id into its IMDB and episode parts.
 *
 * Movies arrive as `tt0133093`; series episodes as `tt0133093:1:2`.
 *
 * @param {string} type
 * @param {string} id
 * @returns {{ imdbId: string, season?: number, episode?: number }}
 */
export function parseStremioId(type, id) {
  const raw = String(id ?? '')
  if (type !== 'series') return { imdbId: raw }

  const [imdbId, season, episode] = raw.split(':')
  return {
    imdbId,
    season: toNumber(season),
    episode: toNumber(episode),
  }
}

/**
 * @param {string | undefined} value
 * @returns {number | undefined}
 */
function toNumber(value) {
  if (value === undefined || value === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}
