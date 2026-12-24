/**
 * The run's verdict on the Content-Security-Policy (`cspViolations.ts`): registered as
 * `globalTeardown`, so it fails the run on every violation recorded in it, including one
 * no test drained and one of an attempt that passed on retry.
 */

import type { FullConfig } from '@playwright/test'
import { judgeViolations, violationsFile } from './cspViolations.js'

export default function judgeRun(config: FullConfig): void {
  for (const outputDir of new Set(config.projects.map((project) => project.outputDir))) {
    judgeViolations(violationsFile(outputDir))
  }
}
