import { ArrowUp, AtSign, Paperclip, Square } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

/** The "@token" the caret is currently typing at the end of the draft. */
const MENTION_TOKEN_RE = /@([^\s@]*)$/

export function Composer() {
  const runStatus = useAppStore((state) => state.runStatus)
  const followUpBusy = useAppStore((state) => state.followUpBusy)
  const sendUserMessage = useAppStore((state) => state.sendUserMessage)
  const stopFollowUp = useAppStore((state) => state.stopFollowUp)
  const rosterIds = useAppStore((state) => state.roomMembers)
  const models = useProviderStore((state) => state.models)
  const mentionModels = rosterIds.flatMap((id) =>
    models.filter((entry) => entry.id === id),
  )
  const [value, setValue] = useState('')
  const [mentionOpen, setMentionOpen] = useState(false)
  const [mentionIndex, setMentionIndex] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 120)}px`
  }, [value])

  const mentionQuery = mentionOpen
    ? (MENTION_TOKEN_RE.exec(value)?.[1] ?? '')
    : ''
  const mentionItems = useMemo(() => {
    if (!mentionOpen) return []
    const needle = mentionQuery.trim().toLowerCase()
    if (!needle) return mentionModels
    return mentionModels.filter((entry) => {
      const name = getAgent(entry.id).name.toLowerCase()
      return name.includes(needle) || entry.id.includes(needle)
    })
  }, [mentionOpen, mentionQuery, mentionModels])
  const activeMention = mentionItems.length
    ? Math.min(mentionIndex, mentionItems.length - 1)
    : 0

  useEffect(() => {
    setMentionIndex(0)
  }, [mentionQuery, mentionOpen])

  const placeholder = followUpBusy
    ? '正在回复…'
    : runStatus === 'running'
      ? '圆桌进行中，输入会作为插话带入后续轮次…'
      : runStatus === 'done' || runStatus === 'stopped' || runStatus === 'error'
        ? '讨论已结束，可以追问；用 @ 指定成员…'
        : '输入你的第一句话，圆桌会结合任务目标开始讨论…'

  const submit = async (): Promise<void> => {
    if (followUpBusy) return
    const trimmed = value.trim()
    if (!trimmed) return
    // Keep the draft when the store rejects the send (e.g. no model configured
    // yet) so the text is never lost while the user fixes the blocking setup.
    const accepted = await sendUserMessage(trimmed)
    if (!accepted) {
      textareaRef.current?.focus()
      return
    }
    setValue('')
    setMentionOpen(false)
    textareaRef.current?.focus()
  }

  const insertMention = (name: string): void => {
    setValue((current) => {
      if (MENTION_TOKEN_RE.test(current)) {
        return current.replace(MENTION_TOKEN_RE, `@${name} `)
      }
      const spacer = current && !/\s$/.test(current) ? ' ' : ''
      return `${current}${spacer}@${name} `
    })
    setMentionOpen(false)
    textareaRef.current?.focus()
  }

  const toggleMentionMenu = (): void => {
    if (mentionOpen) {
      setMentionOpen(false)
      textareaRef.current?.focus()
      return
    }
    setValue((current) => {
      if (MENTION_TOKEN_RE.test(current)) return current
      const spacer = current && !/\s$/.test(current) ? ' ' : ''
      return `${current}${spacer}@`
    })
    setMentionOpen(true)
    textareaRef.current?.focus()
  }

  const handleChange = (next: string): void => {
    setValue(next)
    // Typing "@" opens the picker; deleting the token closes it again.
    const hasToken = MENTION_TOKEN_RE.test(next)
    if (hasToken && !mentionOpen) setMentionOpen(true)
    else if (!hasToken && mentionOpen) setMentionOpen(false)
  }

  return (
    <div className="composer-wrap">
      <div className="composer">
        {mentionOpen ? (
          <div
            className="mention-menu"
            role="listbox"
            aria-label={t('composer.mention')}
          >
            {mentionItems.length === 0 ? (
              <div className="mention-empty">{t('composer.mentionEmpty')}</div>
            ) : (
              mentionItems.map((entry, index) => {
                const member = getAgent(entry.id)
                const active = index === activeMention
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={active ? 'is-active' : ''}
                    onMouseEnter={() => setMentionIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insertMention(member.name)}
                  >
                    <Avatar author={entry.id} size="xs" />
                    <span>{member.name}</span>
                  </button>
                )
              })
            )}
          </div>
        ) : null}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          placeholder={placeholder}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (mentionOpen) {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                if (mentionItems.length > 0) {
                  setMentionIndex((index) => (index + 1) % mentionItems.length)
                }
                return
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                if (mentionItems.length > 0) {
                  setMentionIndex(
                    (index) =>
                      (index - 1 + mentionItems.length) % mentionItems.length,
                  )
                }
                return
              }
              if (event.key === 'Enter' || event.key === 'Tab') {
                if (mentionItems.length > 0) {
                  event.preventDefault()
                  const picked = mentionItems[activeMention]
                  insertMention(getAgent(picked.id).name)
                }
                return
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                setMentionOpen(false)
                return
              }
            }
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void submit()
            } else if (event.key === 'Escape') {
              setMentionOpen(false)
            }
          }}
        />
        <div className="composer-row">
          <button
            type="button"
            className={`icon-btn${mentionOpen ? ' is-active' : ''}`}
            onClick={toggleMentionMenu}
            aria-expanded={mentionOpen}
            title={t('composer.mention')}
            aria-label={t('composer.mention')}
          >
            <AtSign size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            disabled
            aria-disabled="true"
            title="附件上传暂未开放"
            aria-label="附件上传暂未开放"
          >
            <Paperclip size={15} />
          </button>
          <span className="spacer" />
          <span className="composer-hint">Enter 发送 · Shift+Enter 换行</span>
          {followUpBusy ? (
            <button
              type="button"
              className="send-btn is-stop"
              onClick={stopFollowUp}
              title={t('private.stop')}
              aria-label={t('private.stop')}
            >
              <Square size={11} fill="currentColor" />
            </button>
          ) : (
            <button
              type="button"
              className="send-btn"
              onClick={() => void submit()}
              disabled={!value.trim()}
              title={t('composer.send')}
              aria-label={t('composer.send')}
            >
              <ArrowUp size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
