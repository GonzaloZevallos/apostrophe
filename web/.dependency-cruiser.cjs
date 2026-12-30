/* The front module graph of the technical docs. The exclusion patterns live only in
   scripts/docs/front-exclude/ (one JSON string per file), so the generator and this file cannot
   disagree. The generator validates the entries first, so they are read here without checks. */
const { readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')

const directory = join(__dirname, 'scripts/docs/front-exclude')
const exclude = readdirSync(directory)
  .sort()
  .map((name) => JSON.parse(readFileSync(join(directory, name), 'utf8')))
if (exclude.length === 0) throw new Error('no front exclusion in scripts/docs/front-exclude/')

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
