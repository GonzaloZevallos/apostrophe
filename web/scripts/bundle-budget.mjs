// The build's last step: checks `dist/.vite/manifest.json` against the charts budget. All the
// rules live in `bundleBudget.ts`; this file only reads argv, prints and sets the exit code.
import { runBudget } from './bundleBudget.ts'

const { exitCode, lines } = runBudget(process.argv[2] ?? 'dist')
console.log(lines.join('\n'))
process.exitCode = exitCode
