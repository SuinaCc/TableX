interface NewMessageIndicatorProps {
  visible: boolean
  onClick: () => void
}

/** Floating "new messages" affordance shown while the user reads history. */
export function NewMessageIndicator({ visible, onClick }: NewMessageIndicatorProps) {
  if (!visible) return null

  return (
    <button
      type="button"
      className="new-message-indicator"
      onClick={onClick}
      aria-label="回到最新消息"
    >
      有新消息
    </button>
  )
}
