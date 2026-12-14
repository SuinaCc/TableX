import { Copy, CornerUpLeft } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getAgent, getAuthor } from '../data/cast'
import { t } from '../i18n/zh'
import type { TokenUsage } from '../services/providers'
import { useAppStore } from '../stores/useAppStore'
import type { ChatMessage } from '../types'
import { copyText } from '../utils/files'
import { Avatar } from './Avatar'
import { Markdown } from './Markdown'
import { MentionChip } from './MentionChip'

function formatTokens(value?: number): string {
  if (value === undefined) return '–'
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
  return String(value)
}

function usageTitle(usage: TokenUsage): string {
  return `${t('private.tokens')} · 输入 ${usage.inputTokens ?? '–'} / 输出 ${usage.outputTokens ?? '–'}`
}

export function MessageRow({
  message,
  streaming = false,
  error = false,
  modelLabel,
  usage,
}: {
  message: ChatMessage
  streaming?: boolean
  error?: boolean
  modelLabel?: string
  usage?: TokenUsage
}) {
  const showToast = useAppStore((state) => state.showToast)
  const author = message.author ?? 'you'
  const isYou = author === 'you'
  const profile = getAuthor(author)
  const agent = author === 'you' ? null : getAgent(author)

  const handleCopy = async (): Promise<void> => {
    const ok = await copyText(message.text ?? '')
    showToast(ok ? t('toast.copy') : t('toast.copyFailed'))
  }

  const jumpToQuote = (): void => {
    if (!message.replyToId) return
    const target = document.getElementById(`msg-${message.replyToId}`)
    if (!target) return
    const reduce =
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'center',
    })
    target.classList.add('is-flash')
    window.setTimeout(() => target.classList.remove('is-flash'), 1200)
  }

  return (
    <div
      id={`msg-${message.id}`}
      className={`msg-row ${isYou ? 'is-you' : ''}`}
    >
      <Avatar author={author} size="sm" />
      <div className="msg-main">
        <div className="msg-meta">
          <span className="msg-name">{profile.name}</span>
          {agent ? (
            <span className="msg-model">{modelLabel ?? agent.model}</span>
          ) : null}
          {agent ? <span className="msg-role">{agent.role}</span> : null}
          {message.time ? (
            <span className="msg-time">{message.time}</span>
          ) : null}
          {usage ? (
            <span className="msg-usage" title={usageTitle(usage)}>
              ↑{formatTokens(usage.inputTokens)} · ↓{formatTokens(usage.outputTokens)}
            </span>
          ) : null}
        </div>
        {message.replyTo ? (
          <button
            type="button"
            className="msg-reply"
            onClick={jumpToQuote}
            disabled={!message.replyToId}
            title="跳转到被回复的消息"
            style={
              {
                '--reply-color': getAuthor(message.replyTo).color,
              } as CSSProperties
            }
          >
            <CornerUpLeft size={10} className="msg-reply-icon" />
            <span className="msg-reply-label">{t('msg.reply')}</span>
            <MentionChip target={message.replyTo} />
            {message.quote ? (
              <span className="msg-reply-quote">{message.quote}</span>
            ) : null}
          </button>
        ) : null}
        <div
          className={`msg-bubble ${isYou ? 'is-you' : ''} ${
            streaming ? 'is-streaming' : ''
          } ${error ? 'is-error' : ''}`}
          style={!isYou ? { borderColor: `${profile.color}33` } : undefined}
        >
          {streaming && !message.text ? (
            <span className="stream-thinking">{t('private.thinking')}</span>
          ) : (
            <Markdown>{message.text ?? ''}</Markdown>
          )}
          {streaming ? <span className="stream-caret" aria-hidden="true" /> : null}
        </div>
        {!streaming ? (
          <div className="msg-actions">
            <button
              type="button"
              className="mini-btn"
              onClick={handleCopy}
              title={t('deliverable.copy')}
              aria-label={t('deliverable.copy')}
            >
              <Copy size={12} />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
