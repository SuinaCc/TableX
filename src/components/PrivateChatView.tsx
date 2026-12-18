import {
  AlertCircle,
  ArrowUp,
  KeyRound,
  RotateCcw,
  Settings2,
  Square,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { isConfigured } from '../services/providers'
import { useAppStore } from '../stores/useAppStore'
import { useChatStore, type PrivateChatMessage } from '../stores/useChatStore'
import { useProviderStore } from '../stores/useProviderStore'
import type { AgentId } from '../types'
import { Avatar } from './Avatar'
import { MessageRow } from './MessageRow'

// Stable reference: a fresh `[]` inside the selector would re-render forever.
const EMPTY_MESSAGES: PrivateChatMessage[] = []

const PRIVATE_SUGGESTIONS = [
  '帮我把这个想法拆成三个可执行步骤',
  '从这个方案里挑出三个最关键的风险',
  '给我一个更简单、成本更低的替代方案',
]

function PrivateChatInner({ agentId }: { agentId: AgentId }) {
  const agent = getAgent(agentId)
  const config = useProviderStore((state) => state.configs[agentId])
  const storedMessages = useChatStore(
    (state) => state.conversations[agentId],
  )
  const messages = storedMessages ?? EMPTY_MESSAGES
  const streaming = useChatStore((state) => Boolean(state.streaming[agentId]))
  const send = useChatStore((state) => state.send)
  const retry = useChatStore((state) => state.retry)
  const stop = useChatStore((state) => state.stop)
  const openSettings = useAppStore((state) => state.openSettings)
  const showToast = useAppStore((state) => state.showToast)

  const [value, setValue] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickRef = useRef(true)

  const configured = isConfigured(config)
  const last = messages[messages.length - 1]
  const lastText = last?.text ?? ''
  const lastStatus = last?.status

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 140)}px`
  }, [value])

  useEffect(() => {
    const element = scrollRef.current
    if (!element || !stickRef.current) return
    element.scrollTop = element.scrollHeight
  }, [agentId, messages.length, lastText])

  useEffect(() => {
    stickRef.current = true
  }, [agentId])

  const submit = (): void => {
    const text = value.trim()
    if (!text) return
    if (!configured) {
      showToast(t('private.needKey'))
      openSettings(agentId, 'models')
      return
    }
    if (streaming) return
    setValue('')
    stickRef.current = true
    void send(agentId, text).then((result) => {
      if (result === 'no-key') {
        setValue(text)
        showToast(t('private.needKey'))
        openSettings(agentId, 'models')
      } else if (result === 'busy') {
        setValue((current) => current || text)
      }
    })
  }

  const handleStop = (): void => {
    stop(agentId)
    showToast(t('private.stopped'))
  }

  return (
    <section className="private-view">
      <header className="private-header">
        <div className="private-head-left">
          <Avatar author={agentId} size="md" active={streaming} />
          <div>
            <div className="private-name-row">
              <h1>{agent.name}</h1>
              <span className="private-badge">{t('private.badge')}</span>
              {configured ? (
                <span className="private-live">
                  <span className="private-live-dot" />
                  {config?.mode === 'web'
                    ? t('private.webBadge')
                    : t('private.connected')}
                </span>
              ) : (
                <span className="private-offline">未配置</span>
              )}
            </div>
            <p>
              {config?.mode === 'web'
                ? t('private.webBadge')
                : config?.model || agent.model}
            </p>
          </div>
        </div>
        <div className="private-head-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => openSettings(agentId, 'models')}
            title={t('private.settings')}
            aria-label={t('private.settings')}
          >
            <Settings2 size={15} />
          </button>
        </div>
      </header>

      <div
        className="private-scroll"
        ref={scrollRef}
        onScroll={() => {
          const element = scrollRef.current
          if (!element) return
          stickRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 90
        }}
      >
        <div className="private-thread">
          {!configured && messages.length > 0 ? (
            <div className="private-banner is-offline">
              <KeyRound size={12} />
              <span>{t('private.setup')}</span>
              <button
                type="button"
                className="private-banner-action"
                onClick={() => openSettings(agentId, 'models')}
              >
                {t('private.setupAction')}
              </button>
            </div>
          ) : null}

          {messages.length === 0 ? (
            <div className="private-empty">
              <Avatar author={agentId} size="lg" />
              <h2>和 {agent.name} 单独聊聊</h2>
              <p>
                {configured
                  ? '直接提问，或从下面的建议开始。'
                  : '还没有连接模型，配置后即可开始对话。'}
              </p>
              {configured ? (
                <div className="private-suggestions">
                  {PRIVATE_SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="private-suggestion"
                      onClick={() => {
                        setValue(item)
                        textareaRef.current?.focus()
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openSettings(agentId, 'models')}
                >
                  {t('private.setupAction')}
                </button>
              )}
            </div>
          ) : null}

          {messages.map((message) => (
            <MessageRow
              key={message.id}
              message={{
                id: message.id,
                kind: 'message',
                author: message.author,
                text: message.text,
                time: message.time,
              }}
              streaming={message.status === 'streaming'}
              error={message.status === 'error'}
              modelLabel={
                config?.mode === 'web' ? t('private.webBadge') : config?.model
              }
              usage={message.usage}
            />
          ))}

          {lastStatus === 'error' ? (
            <div className="private-error-hint">
              <AlertCircle size={13} />
              <span>{t('private.errorHint')}</span>
              <button
                type="button"
                className="private-banner-action"
                onClick={() => void retry(agentId)}
              >
                <RotateCcw size={11} />
                {t('private.retry')}
              </button>
              <button
                type="button"
                className="private-banner-action"
                onClick={() => openSettings(agentId, 'models')}
              >
                {t('private.openSettings')}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="private-composer">
        <div className={`composer private-composer-box ${streaming ? 'is-streaming' : ''}`}>
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            placeholder={
              configured ? t('private.placeholder') : t('private.placeholderOffline')
            }
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) return
              if (event.nativeEvent.isComposing) return
              event.preventDefault()
              submit()
            }}
          />
          <div className="composer-row">
            <span className="spacer" />
            <span
              className="private-model-chip"
              title={
                config?.mode === 'web'
                  ? t('private.webBadge')
                  : config?.model
              }
            >
              {config?.mode === 'web'
                ? t('private.webBadge')
                : config?.model}
            </span>
            {streaming ? (
              <button
                type="button"
                className="send-btn is-stop"
                onClick={handleStop}
                title={t('private.stop')}
                aria-label={t('private.stop')}
              >
                <Square size={11} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                className="send-btn"
                onClick={submit}
                disabled={!value.trim()}
                title={t('private.send')}
                aria-label={t('private.send')}
              >
                <ArrowUp size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function PrivateChatView() {
  const view = useAppStore((state) => state.view)
  if (view.kind !== 'private') return null
  return <PrivateChatInner agentId={view.agentId} />
}
