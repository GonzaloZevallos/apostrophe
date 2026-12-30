/* The front module graph of the technical docs. The exclusion patterns live only in
   scripts/docs/front-exclude/ (one JSON string per file) and, while it exists, in the array
   scripts/docs/front-exclude.json, so the generator and this file cannot disagree. The generator
   validates the entries first, so they are read here without checks. */
const { existsSync, readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')

const directory = join(__dirname, 'scripts/docs/front-exclude')
const array = join(__dirname, 'scripts/docs/front-exclude.json')
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const exclude = [
  ...readdirSync(directory)
    .sort()
    .map((name) => readJson(join(directory, name))),
  ...(existsSync(array) ? readJson(array) : []),
]
if (exclude.length === 0) throw new Error('no front exclusion in scripts/docs/front-exclude/ or front-exclude.json')

module.exports = {
  forbidden: [],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: exclude },
    tsConfig: { fileName: 'tsconfig.app.json' },
    tsPreCompilationDeps: true,
    reporterOptions: { mermaid: { minify: false } },
  },
}
