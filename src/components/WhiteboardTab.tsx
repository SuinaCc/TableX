import { StickyNote } from 'lucide-react'
import { getAuthor } from '../data/cast'
import { categoryClass } from '../data/whiteboard'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'

export function WhiteboardTab() {
  const items = useAppStore((state) => state.whiteboard)
  const decisions = items.filter((item) => item.category === '决策').length
  const todos = items.filter((item) => item.category === '待办').length

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <StickyNote size={18} />
        </div>
        <div className="empty-title">{t('inspector.whiteboard')}</div>
        <div className="trace-empty-hint">{t('whiteboard.emptyHint')}</div>
      </div>
    )
  }

  return (
    <>
      <div className="wb-summary">
        <span>
          {decisions} {t('inspector.decisions')}
        </span>
        <span>
          {todos} {t('inspector.todos')}
        </span>
      </div>
      <div className="wb-list">
        {items.map((item) => {
          const author = getAuthor(item.author)
          return (
            <div className="wb-item" key={item.id}>
              <div className="wb-item-top">
                <span className={`wb-pill ${categoryClass[item.category]}`}>
                  {item.category}
                </span>
                <span className="wb-item-time">{item.time}</span>
              </div>
              <div className="wb-item-text">{item.text}</div>
              <div className="wb-item-meta">
                <span
                  className="wb-author-dot"
                  style={{ backgroundColor: author.color }}
                />
                {author.name}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
