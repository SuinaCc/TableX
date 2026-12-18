import {
  Activity,
  ArrowRight,
  ClipboardCopy,
  Download,
  FileText,
  ListChecks,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Square,
  StickyNote,
  Sun,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import type { ThemeMode } from '../types'
import { copyText, deliverableToMarkdown, downloadMarkdown } from '../utils/files'

type PaletteGroup = 'run' | 'view' | 'theme' | 'chat' | 'room'

type PaletteCommand = {
  id: string
  group: PaletteGroup
  label: string
  keywords: string
  Icon: LucideIcon
  run: () => void
}

const groupOrder: PaletteGroup[] = ['run', 'view', 'theme', 'chat', 'room']

const groupLabel: Record<PaletteGroup, string> = {
  run: t('palette.group.run'),
  view: t('palette.group.view'),
  theme: t('palette.group.theme'),
  chat: t('palette.group.chat'),
  room: t('palette.group.room'),
}

const themeIcon: Record<ThemeMode, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
}

export function CommandPalette() {
  const paletteOpen = useAppStore((state) => state.paletteOpen)
  const closePalette = useAppStore((state) => state.closePalette)
  const view = useAppStore((state) => state.view)
  const rooms = useAppStore((state) => state.rooms)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const theme = useAppStore((state) => state.theme)
  const runStatus = useAppStore((state) => state.runStatus)
  const runDeliverable = useAppStore((state) => state.runDeliverable)
  const models = useProviderStore((state) => state.models)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  // Footer shows where the next command will land instead of repeating the app name.
  const contextLabel =
    view.kind === 'room'
      ? rooms.find((room) => room.id === activeRoomId)?.title || '当前圆桌'
      : `与 ${getAgent(view.agentId).name} 私聊`

  const commands = useMemo<PaletteCommand[]>(() => {
    const store = useAppStore.getState()
    const list: PaletteCommand[] = []
    const inRoom = view.kind === 'room'
    const ready = Boolean(runDeliverable)
    const liveRunning = runStatus === 'running'

    if (inRoom) {
      list.push({
        id: 'run.toggle',
        group: 'run',
        label: liveRunning
          ? '停止运行'
          : runStatus === 'idle'
            ? '开始讨论'
            : t('palette.run.restart'),
        keywords: 'play pause resume run 运行 暂停 继续 开始 发言 停止',
        Icon: liveRunning
          ? Square
          : runStatus === 'idle'
            ? MessageCircle
            : RotateCcw,
        run: () =>
          runStatus === 'idle'
            ? document.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus()
            : store.togglePlayback(),
      })
      list.push(
        {
          id: 'view.trace',
          group: 'view',
          label: t('palette.view.trace'),
          keywords: 'trace activity timeline 轨迹 运行 工具',
          Icon: Activity,
          run: () => {
            store.setInspectorOpen(true)
            store.setInspectorTab('trace')
          },
        },
        {
          id: 'view.task',
          group: 'view',
          label: t('palette.view.task'),
          keywords: 'task goal constraints 任务 目标 约束',
          Icon: ListChecks,
          run: () => {
            store.setInspectorOpen(true)
            store.setInspectorTab('task')
          },
        },
        {
          id: 'view.whiteboard',
          group: 'view',
          label: t('palette.view.whiteboard'),
          keywords: 'whiteboard notes 白板 决策 待办',
          Icon: StickyNote,
          run: () => {
            store.setInspectorOpen(true)
            store.setInspectorTab('whiteboard')
          },
        },
        {
          id: 'view.deliverable',
          group: 'view',
          label: t('palette.view.deliverable'),
          keywords: 'deliverable result 交付物 结果',
          Icon: FileText,
          run: () => {
            store.setInspectorOpen(true)
            store.setInspectorTab('deliverable')
          },
        },
      )
      if (ready) {
        list.push(
          {
            id: 'view.export',
            group: 'view',
            label: t('palette.view.export'),
            keywords: 'export download markdown 导出 下载',
            Icon: Download,
            run: () => {
              const active = useAppStore.getState().runDeliverable
              if (!active) return
              downloadMarkdown(active)
              store.showToast(t('deliverable.exported'))
            },
          },
          {
            id: 'view.copy',
            group: 'view',
            label: t('palette.view.copy'),
            keywords: 'copy clipboard 复制 剪贴板',
            Icon: ClipboardCopy,
            run: () => {
              const active = useAppStore.getState().runDeliverable
              if (!active) return
              void copyText(deliverableToMarkdown(active)).then((ok) =>
                store.showToast(
                  t(ok ? 'deliverable.copied' : 'toast.copyFailed'),
                ),
              )
            },
          },
        )
      }
    }

    list.push({
      id: 'view.settings',
      group: 'view',
      label: t('palette.view.settings'),
      keywords: 'settings preferences 设置 偏好 主题',
      Icon: Settings2,
      run: () => store.openSettings(),
    })

    for (const mode of ['system', 'light', 'dark'] as ThemeMode[]) {
      list.push({
        id: `theme.${mode}`,
        group: 'theme',
        label: `${t(
          mode === 'system'
            ? 'palette.theme.system'
            : mode === 'light'
              ? 'palette.theme.light'
              : 'palette.theme.dark',
        )}${theme === mode ? ' · 当前' : ''}`,
        keywords: `theme appearance ${mode} 主题 外观 浅色 深色 跟随系统`,
        Icon: themeIcon[mode],
        run: () => store.setTheme(mode),
      })
    }

    if (inRoom) {
      for (const entry of models) {
        const member = getAgent(entry.id)
        list.push({
          id: `chat.${entry.id}`,
          group: 'chat',
          label: `私聊 ${member.name}`,
          keywords: `private chat ${member.name} 私聊`,
          Icon: MessageCircle,
          run: () => store.setView({ kind: 'private', agentId: entry.id }),
        })
      }
    } else {
      list.push({
        id: 'room.home',
        group: 'room',
        label: t('palette.view.home'),
        keywords: 'room roundtable home 圆桌 回到',
        Icon: Users,
        run: () => store.setView({ kind: 'room', id: activeRoomId }),
      })
    }

    list.push({
      id: 'room.new',
      group: 'room',
      label: t('palette.room.new'),
      keywords: 'new room create 新建 圆桌',
      Icon: Plus,
      run: () => store.openCreateRoom(),
    })
    for (const room of rooms) {
      if (room.id === activeRoomId) continue
      list.push({
        id: `room.switch.${room.id}`,
        group: 'room',
        label: room.title,
        keywords: `room switch 圆桌 切换 ${room.task?.title ?? ''}`,
        Icon: Users,
        run: () => store.setView({ kind: 'room', id: room.id }),
      })
    }

    return list
  }, [
    view,
    rooms,
    activeRoomId,
    theme,
    runStatus,
    runDeliverable,
    models,
  ])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return commands
    // Rank matches: label prefix > label substring > keyword/group hit, so
    // typing an exact command name never puts a loosely related item first.
    const scored: { command: PaletteCommand; score: number; index: number }[] =
      []
    commands.forEach((command, index) => {
      const label = command.label.toLowerCase()
      const keywords =
        `${command.keywords} ${groupLabel[command.group]}`.toLowerCase()
      if (label.startsWith(needle)) scored.push({ command, score: 0, index })
      else if (label.includes(needle)) scored.push({ command, score: 1, index })
      else if (keywords.includes(needle)) scored.push({ command, score: 2, index })
    })
    scored.sort((a, b) => a.score - b.score || a.index - b.index)
    return scored.map((entry) => entry.command)
  }, [commands, query])

  useEffect(() => {
    setActive(0)
  }, [query, paletteOpen])

  useEffect(() => {
    setActive((current) =>
      filtered.length === 0 ? 0 : Math.min(current, filtered.length - 1),
    )
  }, [filtered.length])

  useEffect(() => {
    if (!paletteOpen) return
    previousFocus.current = document.activeElement as HTMLElement | null
    setQuery('')
    setActive(0)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => {
      window.clearTimeout(timer)
      previousFocus.current?.focus?.()
    }
  }, [paletteOpen])

  useEffect(() => {
    if (!paletteOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closePalette()
        return
      }
      if (event.key === 'Tab') {
        event.preventDefault()
        inputRef.current?.focus()
        return
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActive((current) =>
          filtered.length === 0 ? 0 : (current + 1) % filtered.length,
        )
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActive((current) =>
          filtered.length === 0
            ? 0
            : (current - 1 + filtered.length) % filtered.length,
        )
        return
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        const command = filtered[active]
        if (command) {
          closePalette()
          command.run()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [paletteOpen, filtered, active, closePalette])

  useEffect(() => {
    if (!paletteOpen) return
    const node = document.querySelector('.palette-item.is-active')
    node?.scrollIntoView({ block: 'nearest' })
  }, [active, paletteOpen, filtered.length])

  const searching = query.trim().length > 0
  let index = -1
  const activeCommand = filtered[active]

  const renderItem = (command: PaletteCommand) => {
    index += 1
    const itemIndex = index
    const isActive = itemIndex === active
    return (
      <button
        key={command.id}
        id={`palette-option-${command.id}`}
        type="button"
        role="option"
        aria-selected={isActive}
        className={`palette-item ${isActive ? 'is-active' : ''}`}
        onMouseEnter={() => setActive(itemIndex)}
        onClick={() => {
          closePalette()
          command.run()
        }}
      >
        <span className="palette-item-icon">
          <command.Icon size={13} />
        </span>
        <span className="palette-item-label">{command.label}</span>
        {isActive ? (
          <ArrowRight size={12} className="palette-enter" />
        ) : null}
      </button>
    )
  }

  return (
    <AnimatePresence>
      {paletteOpen ? (
        <motion.div
          className="palette-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={closePalette}
        >
          <motion.div
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label={t('palette.title')}
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="palette-input-row">
              <Search size={15} className="palette-search-icon" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('palette.placeholder')}
                aria-label={t('palette.placeholder')}
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-autocomplete="list"
                aria-activedescendant={
                  activeCommand
                    ? `palette-option-${activeCommand.id}`
                    : undefined
                }
                spellCheck={false}
                autoComplete="off"
              />
              <kbd className="palette-key">ESC</kbd>
            </div>

            <div
              id="palette-list"
              className="palette-list"
              role="listbox"
              aria-label={t('palette.title')}
            >
              {filtered.length === 0 ? (
                <div className="palette-empty">
                  <Search size={14} />
                  {t('palette.empty')}
                </div>
              ) : searching ? (
                <div className="palette-group">
                  {filtered.map((command) => renderItem(command))}
                </div>
              ) : (
                groupOrder.map((group) => {
                  const items = filtered.filter(
                    (command) => command.group === group,
                  )
                  if (items.length === 0) return null
                  return (
                    <div key={group} className="palette-group">
                      <div className="palette-group-label">
                        {groupLabel[group]}
                      </div>
                      {items.map((command) => renderItem(command))}
                    </div>
                  )
                })
              )}
            </div>

            <div className="palette-foot">
              <span className="palette-hint">{t('palette.hint')}</span>
              <span className="palette-brand" title={contextLabel}>
                <Palette size={10} />
                {contextLabel}
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
