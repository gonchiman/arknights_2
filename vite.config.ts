import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { icedBrowserPlugin } from './scripts/icedBrowserPlugin.mjs'
import { localMetadataPlugin } from './scripts/localMetadataPlugin.mjs'
import { localGameDataPlugin } from './scripts/localGameDataPlugin.mjs'
import { enemySpawnDefaultPlugin } from './scripts/enemySpawnDefaultPlugin.mjs'
import { localGraphExportPlugin } from './scripts/localGraphExportPlugin.mjs'
import { localLabNotebookPlugin } from './scripts/localLabNotebookPlugin.mjs'
import { pageDefaultsPlugin } from './scripts/pageDefaultsPlugin.mjs'

export default defineConfig({
  plugins: [react(), icedBrowserPlugin(), localMetadataPlugin(), localGameDataPlugin(),
    enemySpawnDefaultPlugin(), localGraphExportPlugin(), localLabNotebookPlugin(),
    pageDefaultsPlugin(), {
    // Keep the full stage archives out of both the dev server response and the production bundle.
    name: 'skill-stage-summary',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('.json?skill-stage-summary')) return
      const { version, summary, definitionSha256 } = JSON.parse(source)
      return { code: `export default ${JSON.stringify({ version, summary, definitionSha256 })}`, map: null }
    },
  }],
  worker: { format: 'es', plugins: () => [icedBrowserPlugin()] },
  base: '/arknights_2/',
})
