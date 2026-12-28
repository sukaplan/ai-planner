import { readConfig } from './config.mjs'
// Local-only build. Load credentials at server startup, never in the client.
import { plannerServer } from './server.mjs'
import { access } from 'node:fs/promises'
await access(new URL('../dist/index.html', import.meta.url))
const host = '127.0.0.1'
plannerServer().listen(3000, host, () => {
  console.log('Open http://127.0.0.1:3000')
  console.log(
    readConfig().apiKey
      ? 'Key found. Enable AI planning in Settings to use it.'
      : 'Local planning only. Add OPENAI_API_KEY to .env and restart for AI.',
  )
})
