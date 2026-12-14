import { StickyNote } from 'lucide-react'
import { categoryClass } from '../data/whiteboard'
import { useAppStore } from '../stores/useAppStore'
import type { WhiteboardItem } from '../types'

export function WhiteboardEvent({ item }: { item: WhiteboardItem }) {
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)

  return (
    <button
      type="button"
      className="wb-event"
      onClick={() => {
        setInspectorOpen(true)
        setInspectorTab('whiteboard')
      }}
      title="在白板中查看"
    >
      <span className={`wb-pill ${categoryClass[item.category]}`}>
        {item.category}
      </span>
      <span className="wb-text">{item.text}</span>
      <StickyNote size={13} className="wb-icon" />
    </button>
  )
}
