import { getAgent } from '../data/cast'
import { useAppStore } from '../stores/useAppStore'
import type { AgentId } from '../types'
import { Avatar } from './Avatar'
import { MentionChip } from './MentionChip'

export function TypingBlock({ ids }: { ids: AgentId[] }) {
  const typingReply = useAppStore((state) => state.typingReply)
  if (ids.length === 0) return null
  const single = ids.length === 1 ? getAgent(ids[0]) : null

  return (
    <div className="typing-block">
      <div className="typing-avatars">
        {ids.map((id) => (
          <Avatar key={id} author={id} size="xs" />
        ))}
      </div>
      <div className="typing-copy">
        <span>
          {single ? (
            typingReply ? (
              <>
                {single.name} 正在回复 <MentionChip target={typingReply} />…
              </>
            ) : (
              `${single.name} 正在输入…`
            )
          ) : (
            `${ids.length} 位成员正在并行起草…`
          )}
        </span>
        <span className="typing-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  )
}
