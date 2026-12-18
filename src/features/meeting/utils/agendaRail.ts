import type { RunStatus } from '../../../types'

export type AgendaStepState = 'done' | 'now' | 'paused' | 'upcoming'

/**
 * Derive each agenda step's display state from the real phase index and run
 * status. `waiting` is never synthesized: a step is only "now" while running,
 * or "paused" when a stopped / errored run left the floor on it.
 */
export function agendaStepStates(
  roundCount: number,
  phaseIndex: number,
  runStatus: RunStatus,
): AgendaStepState[] {
  const states: AgendaStepState[] = []
  for (let index = 0; index < roundCount; index += 1) {
    if (runStatus === 'done') {
      states.push('done')
      continue
    }
    if (phaseIndex < 0 || index > phaseIndex) {
      states.push('upcoming')
      continue
    }
    if (index < phaseIndex) {
      states.push('done')
      continue
    }
    states.push(runStatus === 'running' ? 'now' : 'paused')
  }
  return states
}
