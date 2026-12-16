interface MeetingControlBarProps {
  running: boolean
  inspectorOpen: boolean
  onStop: () => void
  onRestart: () => void
  onToggleInspector: () => void
}

/** Existing run controls surfaced as a dedicated control bar; no new unverified actions. */
export function MeetingControlBar({
  running,
  inspectorOpen,
  onStop,
  onRestart,
  onToggleInspector,
}: MeetingControlBarProps) {
  return (
    <div className="meeting-control-bar">
      {running ? (
        <button type="button" className="ctrl primary is-stop" onClick={onStop}>
          停止
        </button>
      ) : (
        <button type="button" className="ctrl primary" onClick={onRestart}>
          再次运行
        </button>
      )}
      <button
        type="button"
        className={`ctrl ${inspectorOpen ? 'is-on' : ''}`}
        onClick={onToggleInspector}
        aria-label="切换信息面板"
      >
        面板
      </button>
    </div>
  )
}
