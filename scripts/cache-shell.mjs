// Append a versioned static asset list to the built notification worker.
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'

const files = [
  'index.html',
  'manifest.webmanifest',
  'brand.svg',
  'grain.svg',
  'hills.svg',
  'planner-192.png',
  'planner-512.png',
  ...(await readdir('dist/assets'))
    .sort()
    .filter((name) => /\.(js|css|woff2)$/.test(name))
    .map((name) => 'assets/' + name),
]
const worker = await readFile('public/push-worker.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const file of files)
  hash.update(file).update(await readFile('dist/' + file))
await writeFile(
  'dist/push-worker.js',
  worker +
    '\ncacheShell(' +
    JSON.stringify(hash.digest('hex')) +
    ', ' +
    JSON.stringify(files.map((file) => '/' + file)) +
    ')\n',
)
