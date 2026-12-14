import {
  AtSign,
  Check,
  Loader2,
  Pause,
  Plus,
  Sparkles,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import type { AgentActivity, AgentId, ChatMessage } from '../types'
import { extractMentions } from '../utils/mentions'
import { Avatar } from './Avatar'

type AgentState = 'idle' | 'working' | 'standby' | 'paused' | 'done'

const stateLabel: Record<AgentState, string> = {
  idle: t('agent.state.idle'),
  working: t('agent.state.working'),
  standby: t('agent.state.standby'),
  paused: t('agent.state.paused'),
  done: t('agent.state.done'),
}

function StateIcon({ state }: { state: AgentState }) {
  if (state === 'working') return <Loader2 size={9} className="spin" />
  if (state === 'done') return <Check size={9} />
  if (state === 'paused') return <Pause size={8} />
  return <Sparkles size={8} />
}

function lastActivityFor(
  messages: ChatMessage[],
  id: AgentId,
): AgentActivity | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (
      message.kind === 'activity' &&
      message.activity &&
      message.activity.agent === id
    ) {
      return message.activity
    }
  }
  return null
}

function lastWorkActivityFor(
  messages: ChatMessage[],
  id: AgentId,
): AgentActivity | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (
      message.kind === 'activity' &&
      message.activity &&
      message.activity.agent === id &&
      message.activity.kind !== 'handoff'
    ) {
      return message.activity
    }
  }
  return null
}

export function AgentRail() {
  const configs = useProviderStore((state) => state.configs)
  const models = useProviderStore((state) => state.models)
  const messages = useAppStore((state) => state.messages)
  const typing = useAppStore((state) => state.typing)
  const playing = useAppStore((state) => state.playing)
  const started = useAppStore((state) => state.started)
  const finished = useAppStore((state) => state.finished)
  const openSettings = useAppStore((state) => state.openSettings)

  const lastMessage = messages[messages.length - 1]
  const runningActivity =
    playing && lastMessage?.kind === 'activity'
      ? lastMessage.activity
      : undefined
  const mentionedTargets =
    !finished && lastMessage?.kind === 'message' && lastMessage.text
      ? extractMentions(lastMessage.text)
      : []

  return (
    <div className="agent-rail">
      {models.map((entry) => {
        const id = entry.id
        const agent = getAgent(id)
        const activity = lastActivityFor(messages, id)
        const workActivity = lastWorkActivityFor(messages, id)
        const activeActivity =
          runningActivity?.agent === id ? runningActivity : undefined
        const mentioned =
          lastMessage?.kind === 'message' &&
          lastMessage.author !== id &&
          (mentionedTargets.includes(id) || mentionedTargets.includes('all'))
        const state: AgentState = finished
          ? 'done'
          : typing.includes(id) || activeActivity
            ? 'working'
            : playing
              ? 'standby'
              : started
                ? 'paused'
                : 'idle'
        const detail =
          state === 'working'
            ? activeActivity?.title ?? t('agent.detail.working')
            : state === 'done'
              ? workActivity?.title ?? activity?.title ?? t('agent.detail.done')
              : state === 'paused'
                ? t('agent.detail.paused')
                : mentioned
                  ? t('agent.detail.mentioned')
                  : activity?.title ?? agent.tagline

        return (
          <div
            key={id}
            className={`agent-card is-${state} ${
              mentioned ? 'is-mentioned' : ''
            }`}
            style={{ '--agent-color': agent.color } as CSSProperties}
            title={`${agent.name} · ${configs[id]?.model || agent.model} · ${stateLabel[state]}${
              mentioned ? ' · 刚被点名' : ''
            }`}
          >
            <Avatar author={id} size="sm" active={state === 'working'} />
            <div className="agent-copy">
              <div className="agent-name-row">
                <span className="agent-name">{agent.name}</span>
                {mentioned ? (
                  <span className="agent-ping" title="刚被点名">
                    <AtSign size={8} />
                  </span>
                ) : null}
                <span className={`agent-state is-${state}`}>
                  <StateIcon state={state} />
                  {stateLabel[state]}
                </span>
              </div>
              <div className="agent-detail">{detail}</div>
            </div>
          </div>
        )
      })}
      <button
        type="button"
        className="invite"
        onClick={openSettings}
        title={t('room.invite')}
      >
        <Plus size={11} />
        {t('room.invite')}
      </button>
    </div>
  )
}
