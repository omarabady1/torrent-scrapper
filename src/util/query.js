/**
 * Builds the text query for indexes that search by name:
 * "Title S01E02" for an episode, "Title 2023" for a movie.
 *
 * Punctuation is dropped because release names leave it out ("X-Men '97"
 * is released as "X-Men.97") and some indexes fail on it: Torrents.csv
 * answers HTTP 500 to an apostrophe, and Knaben's exact-words match misses.
 *
 * @param {import('../providers/index.js').SearchContext} context
 * @returns {string}
 */
export function searchQuery({ title, year, type, season, episode }) {
  const name = cleanTitle(title)
  return type === 'series' && season && episode
    ? `${name} S${pad(season)}E${pad(episode)}`
    : [name, year].filter(Boolean).join(' ')
}

/**
 * @param {string} title
 * @returns {string}
 */
export function cleanTitle(title) {
  return String(title ?? '')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * @param {number} value
 * @returns {string}
 */
export function pad(value) {
  return String(value).padStart(2, '0')
}
