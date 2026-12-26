/**
 * A tap that saves, with the page's clock paused (GH-2158). The app needs its own timers to
 * send the save and to show the answer, so the clock is stepped while the tap and the request
 * run. The wait names where it stopped, so a save that is never sent or never answered fails
 * within the `expect` timeout and says whether the request went out. The state holds no body,
 * name, amount or id.
 */

import type { Page, Request, Response } from '@playwright/test'
import { expect } from '../fixtures.js'
import { STEP_MS, type PageClock } from './clock.js'

/** Taps with `tap` and returns the successful answer to the request `isSave` recognises. */
export async function pausedSave(
  page: Page,
  clock: PageClock,
  isSave: (request: Request) => boolean,
  tap: () => Promise<unknown>,
): Promise<Response> {
  let sent: Request | undefined
  let answer: Response | undefined
  let requestFailed = false
  const onRequest = (request: Request): void => {
    if (isSave(request)) sent = request
  }
  const onResponse = (response: Response): void => {
    if (response.request() === sent) answer = response
  }
  const onRequestFailed = (request: Request): void => {
    if (request === sent) requestFailed = true
  }
  page.on('request', onRequest)
  page.on('response', onResponse)
  page.on('requestfailed', onRequestFailed)

  let tapped = false
  let tapFailure: { error: unknown } | undefined
  // Not awaited here: the tap needs the clock to be stepped while it runs.
  void tap().then(
    () => (tapped = true),
    (error: unknown) => (tapFailure = { error }),
  )

  const state = (): string => {
    if (sent === undefined) return tapped ? 'tapped, request not sent' : 'tap not finished'
    if (requestFailed) return 'request failed'
    if (answer === undefined) return 'sent, no answer'
    if (!answer.ok()) return `answered ${answer.status()}`
    return tapped ? 'answered' : 'tap not finished'
  }
  try {
    await expect
      .poll(
        async () => {
          if (tapFailure !== undefined) throw tapFailure.error
          await clock.step(STEP_MS)
          return state()
        },
        { intervals: [STEP_MS], message: 'pausedSave: the save was not answered' },
      )
      .toBe('answered')
  } finally {
    page.off('request', onRequest)
    page.off('response', onResponse)
    page.off('requestfailed', onRequestFailed)
  }
  if (answer === undefined) throw new Error('pausedSave: no answer to return')
  return answer
}
