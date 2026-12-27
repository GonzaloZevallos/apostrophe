// @vitest-environment node
/**
 * No asset is inlined as a `data:` address: the Content-Security-Policy blocks `data:`
 * (the ADR 20261224 on the browser protections). Seven small Geist subsets are under Vite's
 * default limit and load only for Vietnamese and extended Cyrillic letters, so no e2e run
 * would notice them missing. Read from the config itself: nothing needs a built front.
 */

import { describe, expect, it } from 'vitest'
import config from '../../vite.config'

describe('the build of the front', () => {
  it('inlines no asset', () => {
    expect(config.build?.assetsInlineLimit).toBe(0)
  })
})
