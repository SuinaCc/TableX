import { Plus, Star } from 'lucide-react'
import { getAgent } from '../../../data/cast'
import { useAppStore } from '../../../stores/useAppStore'
import type { AgentId } from '../../../types'
import { Avatar } from '../../../components/Avatar'

type Presence = 'host' | 'speaking' | 'contributed' | 'waiting'

interface ExpertPresenceBarProps {
  /** Room roster: the authoritative member list for this meeting. */
  memberIds: AgentId[]
  /** Members currently typing/streaming, from the real typing state. */
  typing: AgentId[]
  /** Real message authors; used to tell contributed members apart from waiting ones. */
  contributors: Set<AgentId>
  /** The member whose real profile role marks them as the host, if any. */
  hostId?: AgentId
  /** Optional invite handler; the connected wrapper wires the real picker. */
  onInvite?: () => void
}

const PRESENCE_LABEL: Record<Presence, string> = {
  host: '主持',
  speaking: '正在发言',
  contributed: '已发言',
  waiting: '待发言',
}

function presenceOf(
  id: AgentId,
  typing: AgentId[],
  contributors: Set<AgentId>,
  hostId?: AgentId,
): Presence {
  // Speaking wins over the host badge: a host who is typing is still speaking.
  if (typing.includes(id)) return 'speaking'
  if (hostId && id === hostId) return 'host'
  if (contributors.has(id)) return 'contributed'
  return 'waiting'
}

/**
 * Expert presence as seat cards: roster, typing state and real message authors
 * only. No fabricated activity, no simultaneous blinking.
 */
export function ExpertPresenceBar({
  memberIds,
  typing,
  contributors,
  hostId,
  onInvite,
}: ExpertPresenceBarProps) {
  if (memberIds.length === 0) return null

  return (
    <div className="seats" aria-label="专家阵容状态">
      <ul className="seats-list">
        {memberIds.map((id) => {
          const profile = getAgent(id)
          const presence = presenceOf(id, typing, contributors, hostId)
          return (
            <li
              key={id}
              className={`seat is-${presence}`}
              data-author={id}
              title={`${profile.name} · ${profile.role || '成员'} · ${PRESENCE_LABEL[presence]}`}
            >
              <Avatar author={id} size="sm" active={presence === 'speaking'} />
              <span className="seat-copy">
                <span className="seat-name">
                  {profile.name}
                  {presence === 'host' ? (
                    <Star size={11} className="seat-host" aria-label="主持人" />
                  ) : null}
                </span>
                <span className="seat-state">
                  <span className="presence-dot" aria-hidden="true" />
                  {PRESENCE_LABEL[presence]}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
      {onInvite ? (
        <button
          type="button"
          className="seat-add"
          onClick={onInvite}
          title="邀请成员"
          aria-label="邀请成员"
        >
          <Plus size={15} />
        </button>
      ) : null}
    </div>
  )
}

/** Convenience wrapper that reads the real meeting state from the store. */
export function ConnectedExpertPresenceBar() {
  const memberIds = useAppStore((state) => state.roomMembers)
  const typing = useAppStore((state) => state.typing)
  const messages = useAppStore((state) => state.messages)
  const openInvitePicker = useAppStore((state) => state.openInvitePicker)
  const contributors = new Set<AgentId>(
    messages
      .filter((message) => message.kind === 'message' && message.author && message.author !== 'you')
      .map((message) => message.author as AgentId),
  )
  // Host is a real member whose profile role explicitly marks them as host.
  const hostId = memberIds.find((id) => getAgent(id).role.includes('主持'))
  return (
    <ExpertPresenceBar
      memberIds={memberIds}
      typing={typing}
      contributors={contributors}
      hostId={hostId}
      onInvite={openInvitePicker}
    />
  )
}
