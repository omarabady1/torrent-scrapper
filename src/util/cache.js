/**
 * Creates a small TTL cache with a bounded number of entries.
 *
 * Insertion order is used as the eviction order, which is good enough for
 * search results where older keys are also the least likely to be requested
 * again.
 *
 * @param {{ ttlMs?: number, max?: number }} [options]
 */
export function createCache({ ttlMs = 10 * 60 * 1000, max = 500 } = {}) {
  const store = new Map()

  return {
    /**
     * @param {string} key
     * @returns {any | undefined} `undefined` when missing or expired.
     */
    get(key) {
      const entry = store.get(key)
      if (!entry) return undefined
      if (entry.expires <= Date.now()) {
        store.delete(key)
        return undefined
      }
      return entry.value
    },

    /**
     * @param {string} key
     * @param {any} value
     */
    set(key, value) {
      if (store.size >= max) {
        store.delete(store.keys().next().value)
      }
      store.set(key, { value, expires: Date.now() + ttlMs })
    },
  }
}
