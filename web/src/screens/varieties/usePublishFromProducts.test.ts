/**
 * `lineFor` at its pure seam: the one place the line under "Publish catalog" is decided, with
 * the precedence not-ready, then nothing-to-offer, then the last tap outcome.
 */

import { describe, expect, test } from 'vitest'
import type { PinnedCatalog } from '../../api/pinnedCatalog'
import { lineFor } from './usePublishFromProducts'

function readiness(over: Partial<PinnedCatalog>): PinnedCatalog {
  return {
    token_saved_on: null,
    own_chat: null,
    channel_chat: null,
    can_publish: true,
    publish_blocked_by: null,
    status: null,
    ...over,
  }
}

const READY = readiness({})
const NOT_TESTED = readiness({ can_publish: false, publish_blocked_by: 'not_tested' })
const NO_CHANNEL = readiness({ can_publish: false, publish_blocked_by: 'channel_missing' })

describe('lineFor', () => {
  test('not_tested maps to the no-bot line and channel_missing to the no-channel line', () => {
    expect(lineFor({ readiness: NOT_TESTED, tapOutcome: { kind: 'idle' } })).toEqual({
      kind: 'notReady',
      reason: 'products:publish.notReady.noBot',
    })
    expect(lineFor({ readiness: NO_CHANNEL, tapOutcome: { kind: 'idle' } })).toEqual({
      kind: 'notReady',
      reason: 'products:publish.notReady.noChannel',
    })
  })

  test('not ready wins over every tap outcome, including a refused one before the flip', () => {
    const outcomes = [
      { kind: 'nothingToOffer' },
      { kind: 'refused', text: 'Telegram said no' },
      { kind: 'offline' },
      { kind: 'failed', text: 'Check the details and try again.' },
    ] as const
    for (const tapOutcome of outcomes) {
      expect(lineFor({ readiness: READY, tapOutcome }) !== null).toBe(true)
      expect(lineFor({ readiness: NOT_TESTED, tapOutcome })).toEqual({
        kind: 'notReady',
        reason: 'products:publish.notReady.noBot',
      })
    }
  })

  test('with a ready or unread readiness, the tap outcome is the line', () => {
    for (const r of [READY, undefined]) {
      expect(lineFor({ readiness: r, tapOutcome: { kind: 'nothingToOffer' } })).toEqual({
        kind: 'nothingToOffer',
      })
      expect(lineFor({ readiness: r, tapOutcome: { kind: 'refused', text: 'No' } })).toEqual({
        kind: 'refused',
        text: 'No',
      })
      expect(lineFor({ readiness: r, tapOutcome: { kind: 'offline' } })).toEqual({ kind: 'offline' })
      expect(lineFor({ readiness: r, tapOutcome: { kind: 'failed', text: 'Oops' } })).toEqual({
        kind: 'failed',
        text: 'Oops',
      })
    }
  })

  test('nothing to say gives no line', () => {
    expect(lineFor({ readiness: READY, tapOutcome: { kind: 'idle' } })).toBeNull()
    expect(lineFor({ readiness: undefined, tapOutcome: { kind: 'idle' } })).toBeNull()
  })

  test('a not-ready answer with no blocked_by reason, or a blocked_by while publishable, gives no line', () => {
    expect(
      lineFor({ readiness: readiness({ can_publish: true, publish_blocked_by: 'not_tested' }), tapOutcome: { kind: 'idle' } }),
    ).toBeNull()
    expect(
      lineFor({ readiness: readiness({ can_publish: false, publish_blocked_by: null }), tapOutcome: { kind: 'idle' } }),
    ).toBeNull()
  })
})
