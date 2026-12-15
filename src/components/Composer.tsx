import { ArrowUp, AtSign, Paperclip, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

export function Composer() {
  const runStatus = useAppStore((state) => state.runStatus)
  const followUpBusy = useAppStore((state) => state.followUpBusy)
  const sendUserMessage = useAppStore((state) => state.sendUserMessage)
  const stopFollowUp = useAppStore((state) => state.stopFollowUp)
  const showToast = useAppStore((state) => state.showToast)
  const rosterIds = useAppStore((state) => state.roomMembers)
  const models = useProviderStore((state) => state.models)
  const mentionModels = rosterIds.flatMap((id) =>
    models.filter((entry) => entry.id === id),
  )
  const [value, setValue] = useState('')
  const [mentionOpen, setMentionOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 120)}px`
  }, [value])

  const placeholder = followUpBusy
    ? '正在回复…'
    : runStatus === 'running'
      ? '圆桌进行中，输入会作为插话带入后续轮次…'
      : runStatus === 'done' || runStatus === 'stopped' || runStatus === 'error'
        ? '讨论已结束，可以追问；用 @ 指定成员…'
        : '输入你的第一句话，圆桌会结合任务目标开始讨论…'

  const submit = (): void => {
    if (followUpBusy) return
    const trimmed = value.trim()
    if (!trimmed) return
    sendUserMessage(trimmed)
    setValue('')
    setMentionOpen(false)
    textareaRef.current?.focus()
  }

  const insertMention = (name: string): void => {
    setValue((current) => `${current}@${name} `.trimStart())
    setMentionOpen(false)
    textareaRef.current?.focus()
  }

  return (
    <div className="composer-wrap">
      <div className="composer">
        {mentionOpen ? (
          <div className="mention-menu">
            {mentionModels.map((entry) => {
              const member = getAgent(entry.id)
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => insertMention(member.name)}
                >
                  <Avatar author={entry.id} size="xs" />
                  <span>{member.name}</span>
                </button>
              )
            })}
          </div>
        ) : null}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit()
            } else if (event.key === 'Escape') {
              setMentionOpen(false)
            }
          }}
        />
        <div className="composer-row">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMentionOpen((open) => !open)}
            title={t('composer.mention')}
            aria-label={t('composer.mention')}
          >
            <AtSign size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => showToast(t('toast.attach'))}
            title={t('composer.attach')}
            aria-label={t('composer.attach')}
          >
            <Paperclip size={15} />
          </button>
          <span className="spacer" />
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
              onClick={submit}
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
