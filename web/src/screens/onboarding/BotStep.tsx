/**
 * Step 4, "Connect your Telegram bot": the owner's integrations form without its link to
 * the catalog, and the line that says where the catalog is published, shown only once the bot
 * is saved. A successful Probarlo (the only save) passes the step as `done`; a failed one
 * shows its reason and sends nothing. A bot saved earlier shows "Hecho", the line and
 * "Continue". "Skip" belongs to the frame.
 */

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NetworkError } from '../../api/client'
import { keys } from '../../api/keys'
import { readPinnedCatalog } from '../../api/pinnedCatalog'
import { sendPass } from '../../api/onboarding'
import ErrorGenerico from '../../components/ErrorGenerico'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { IntegrationsForm } from '../settings/IntegrationsGroup'
import StepSubmit from './StepSubmit'
import { useOnboardingWrite } from './useOnboardingWrite'
import type { StepBodyProps } from './stepBodies'
import { CHECKLIST_DONE } from '../../copy/inicio'
import { ONBOARDING_TEXT } from '../../copy/onboarding'

export const PUBLISH_LINE = ONBOARDING_TEXT.publishItFromVarieties

export default function BotStep({ progress, onDirtyChange, onProgress }: StepBodyProps) {
  const query = useQuery({
    queryKey: keys.pinnedCatalog(),
    queryFn: readPinnedCatalog,
  })
  const [tested, setTested] = useState(false)
  const { run, sending, notice } = useOnboardingWrite(onProgress)
  const done = progress.steps.find((item) => item.step === 'bot')?.state === 'done'
  const send = () => run(() => sendPass('bot', 'done'))

  if (query.data === undefined) {
    if (query.isError) return query.error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />
    return <Loading />
  }
  return (
    <>
      {(done || tested) && <span className="onboarding__insignia">{CHECKLIST_DONE}</span>}
      <IntegrationsForm
        initial={query.data}
        showCatalogLink={false}
        actions="inline"
        onDirtyChange={onDirtyChange}
        onSaved={() => {
          setTested(true)
          void send()
        }}
      />
      {(done || tested) && <p className="pie">{PUBLISH_LINE}</p>}
      {(done || tested) && (
        <StepSubmit disabled={sending} onSubmit={() => void send()}>
          {ONBOARDING_TEXT.continue}
        </StepSubmit>
      )}
      {notice}
    </>
  )
}
