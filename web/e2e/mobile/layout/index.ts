/** The layout check's collectors, one per layout rule: a rule with none is a type error. */

import type { LayoutRule } from '../../../src/mobile-standard/violation.ts'
import type { Collector } from '../collect.js'
import { RAW_CONTROL } from './rawControl.js'

const BY_RULE: Record<LayoutRule, Collector> = { 'raw-control': RAW_CONTROL }

export const LAYOUT_COLLECTORS: readonly Collector[] = Object.values(BY_RULE)
