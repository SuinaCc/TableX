import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { AgentActivityRow } from './AgentActivityRow'
import { ConductorNote } from './ConductorNote'
import { DeliverableCard } from './DeliverableCard'
import { MessageRow } from './MessageRow'
import { PhaseDivider } from './PhaseDivider'
import { TypingBlock } from './TypingBlock'
import { WhiteboardEvent } from './WhiteboardEvent'

export function MessageList() {
  const messages = useAppStore((state) => state.messages)
  const typing = useAppStore((state) => state.typing)
  const playing = useAppStore((state) => state.playing)
  const streamingMessageId = useAppStore((state) => state.streamingMessageId)
  const configs = useProviderStore((state) => state.configs)

  return (
    <>
      {messages.map((message, index) => {
        switch (message.kind) {
          case 'activity':
            return message.activity ? (
              <AgentActivityRow
                key={message.id}
                activity={message.activity}
                running={playing && index === messages.length - 1}
              />
            ) : null
          case 'phase':
            return message.phase ? (
              <PhaseDivider
                key={message.id}
                round={message.phase.round}
                title={message.phase.title}
              />
            ) : null
          case 'conductor':
            return message.text ? (
              <ConductorNote key={message.id} text={message.text} tone={message.tone} />
            ) : null
          case 'whiteboard':
            return message.whiteboard ? (
              <WhiteboardEvent
                key={message.id}
                item={message.whiteboard}
              />
            ) : null
          case 'deliverable':
            return <DeliverableCard key={message.id} />
          case 'message':
            return (
              <MessageRow
                key={message.id}
                message={message}
                streaming={message.id === streamingMessageId}
                modelLabel={
                  message.author && message.author !== 'you'
                    ? configs[message.author].mode === 'web'
                      ? t('private.webBadge')
                      : configs[message.author].model || undefined
                    : undefined
                }
              />
            )
          default:
            return null
        }
      })}
      <TypingBlock ids={typing} />
    </>
  )
}
