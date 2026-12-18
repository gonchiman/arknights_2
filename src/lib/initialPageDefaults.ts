import defaults from '../data/pageDefaults.json' with { type: 'json' }
import type { PageDefaults } from './pageDefaults'

// Read on entry. A development edit must not reset an analysis already in progress.
export let initialPageDefaults = defaults as PageDefaults

if (import.meta.hot) {
  import.meta.hot.accept('../data/pageDefaults.json', updated => {
    if (updated) initialPageDefaults = updated.default
  })
}
