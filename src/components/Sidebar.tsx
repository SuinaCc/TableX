import {
  BookOpen,
  Code2,
  Ellipsis,
  MessageSquare,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { t } from '../i18n/zh'
import {
  modelCount,
  totalCostCny,
  totalRequests,
} from '../services/usage'
import { useAppStore } from '../stores/useAppStore'
import { useChatStore } from '../stores/useChatStore'
import { useProviderStore } from '../stores/useProviderStore'
import { useUsageStore } from '../stores/useUsageStore'
import type { RoomEntry, RoomSummary, RoomTemplate, RunStatus } from '../types'
import { Avatar } from './Avatar'
import { IconTile, type IconTileTone } from './IconTile'

function previewOf(text: string): string {
  const plain = text
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > 30 ? `${plain.slice(0, 30)}…` : plain
}

function templateTone(template: RoomTemplate): IconTileTone {
  if (template === 'product') return 'accent'
  if (template === 'code') return 'blue'
  if (template === 'reading') return 'gold'
  return 'neutral'
}

function RoomIcon({ template }: { template: RoomTemplate }) {
  const Icon =
    template === 'product'
      ? Users
      : template === 'code'
        ? Code2
        : template === 'reading'
          ? BookOpen
          : MessageSquare
  return (
    <IconTile tone={templateTone(template)} size="md">
      <Icon size={15} />
    </IconTile>
  )
}

function statusText(status: RunStatus): string {
  if (status === 'running') return '进行中'
  if (status === 'done') return '已交付'
  if (status === 'stopped') return '已停止'
  if (status === 'error') return '出错'
  return '待开始'
}

function statusDotClass(status: RunStatus): string {
  if (status === 'running') return 'run'
  if (status === 'done') return 'ok'
  if (status === 'error') return 'danger'
  return ''
}

function PrivateItem({ chat }: { chat: RoomSummary }) {
  const view = useAppStore((state) => state.view)
  const setView = useAppStore((state) => state.setView)
  if (!chat.agentId) return null
  const active = view.kind === 'private' && view.agentId === chat.agentId

  return (
    <button
      type="button"
      className={`side-item side-private-item ${active ? 'is-active' : ''}`}
      onClick={() => setView({ kind: 'private', agentId: chat.agentId! })}
    >
      <Avatar author={chat.agentId} size="sm" />
      <span className="side-copy">
        <span className="side-title">{chat.title}</span>
        <span className="side-sub">{chat.subtitle}</span>
      </span>
      <span className="side-time">{chat.time}</span>
    </button>
  )
}

type RoomItemProps = {
  room: RoomEntry
  adminOpen: boolean
  dragging: boolean
  dropTarget: boolean
  onDragStart: (roomId: string) => void
  onDragOver: (roomId: string) => void
  onDrop: (roomId: string) => void
  onDragEnd: () => void
  onOpenAdmin: (roomId: string) => void
}

function RoomItem({
  room,
  adminOpen,
  dragging,
  dropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onOpenAdmin,
}: RoomItemProps) {
  const view = useAppStore((state) => state.view)
  const switchRoom = useAppStore((state) => state.switchRoom)
  const runStatus = useAppStore((state) => state.runStatus)
  const active = view.kind === 'room' && view.id === room.id
  const status: RunStatus = active ? runStatus : room.status
  const taskTitle = room.task?.title.trim() ?? ''
  const subtitle =
    taskTitle && taskTitle !== room.title
      ? taskTitle
      : room.task?.goal.trim() || '待设定任务'

  return (
    <div
      className={`side-row${dragging ? ' is-dragging' : ''}${
        dropTarget ? ' is-drop-target' : ''
      }`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', room.id)
        onDragStart(room.id)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        onDragOver(room.id)
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop(room.id)
      }}
      onDragEnd={onDragEnd}
    >
      <button
        type="button"
        className={`side-item ${active ? 'is-active' : ''}`}
        onClick={() => void switchRoom(room.id)}
      >
        <RoomIcon template={room.template} />
        <span className="side-copy">
          <span className="side-title">{room.title}</span>
          <span className="side-sub">{subtitle}</span>
        </span>
        <span className={`side-status is-${status}`}>
          <span className={`dot ${statusDotClass(status)}`} />
          {statusText(status)}
        </span>
      </button>
      <button
        type="button"
        className={`side-more${adminOpen ? ' is-open' : ''}`}
        onClick={(event) => {
          event.stopPropagation()
          onOpenAdmin(room.id)
        }}
        aria-label={t('room.admin.more')}
        title={t('room.admin.more')}
      >
        <Ellipsis size={14} />
      </button>
    </div>
  )
}

export function Sidebar() {
  const search = useAppStore((state) => state.search)
  const setSearch = useAppStore((state) => state.setSearch)
  const rooms = useAppStore((state) => state.rooms)
  const openCreateRoom = useAppStore((state) => state.openCreateRoom)
  const openPrivatePicker = useAppStore((state) => state.openPrivatePicker)
  const conversations = useChatStore((state) => state.conversations)
  const models = useProviderStore((state) => state.models)
  const usage = useUsageStore((state) => state.summary)
  const monthlyBudgetCny = useAppStore((state) => state.monthlyBudgetCny)
  const monthCost = totalCostCny(usage.month)
  const todayCost = totalCostCny(usage.today)
  const usageModels = modelCount(usage.month)
  const usageRequests = totalRequests(usage.month)
  const budgetPercent = Math.min(
    100,
    (monthCost / Math.max(1, monthlyBudgetCny)) * 100,
  )
  const barWidth = monthCost > 0 ? Math.max(2, budgetPercent) : 0
  const budgetLabel =
    monthCost > 0 && budgetPercent < 1 ? '<1%' : `${Math.round(budgetPercent)}%`
  const usageTitle = `本月 ${usageRequests} 次调用 · 今日 ¥${todayCost.toFixed(2)} · 按内置单价估算，软预算 ¥${monthlyBudgetCny}`
  const adminRoomId = useAppStore((state) => state.adminRoomId)
  const openRoomAdmin = useAppStore((state) => state.openRoomAdmin)
  const moveRoom = useAppStore((state) => state.moveRoom)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const dropRoom = (targetId: string): void => {
    if (dragId && dragId !== targetId) void moveRoom(dragId, targetId)
    setDragId(null)
    setOverId(null)
  }

  // Only started chats are listed; the picker starts new ones.
  const livePrivateChats: RoomSummary[] = []
  for (const entry of models) {
    const thread = conversations[entry.id]
    if (!thread?.length) continue
    const last = thread[thread.length - 1]
    const subtitle = entry.model || '尚未开始对话'
    const preview =
      last.status === 'streaming' && !last.text.trim()
        ? t('private.replying')
        : previewOf(last.text) || subtitle
    livePrivateChats.push({
      id: `private-${entry.id}`,
      kind: 'private',
      title: entry.name,
      subtitle: preview,
      time: last.time || '',
      agentId: entry.id,
    })
  }

  const query = search.trim().toLowerCase()
  const matches = (text: string): boolean =>
    !query || text.toLowerCase().includes(query)
  const filteredPrivate = livePrivateChats.filter(
    (chat) => matches(chat.title) || matches(chat.subtitle),
  )
  const filteredRooms = rooms.filter(
    (room) =>
      matches(room.title) ||
      matches(room.task?.title ?? '') ||
      matches(room.task?.goal ?? ''),
  )

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <label className="search-box">
          <Search size={14} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('nav.search')}
            aria-label={t('nav.search')}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="清空搜索"
            >
              <X size={12} />
            </button>
          ) : null}
        </label>
      </div>

      <div className="sidebar-scroll">
        <section>
          <div className="section-label section-label-row">
            <span>{t('nav.rooms')}</span>
            <button
              type="button"
              className="section-add"
              onClick={openCreateRoom}
              title={t('nav.newRoom')}
              aria-label={t('nav.newRoom')}
            >
              <Plus size={13} />
            </button>
          </div>
          {filteredRooms.map((room) => (
            <RoomItem
              key={room.id}
              room={room}
              adminOpen={adminRoomId === room.id}
              dragging={dragId === room.id}
              dropTarget={overId === room.id && dragId !== room.id}
              onDragStart={(roomId) => {
                setDragId(roomId)
                setOverId(roomId)
              }}
              onDragOver={(roomId) => {
                if (dragId && dragId !== roomId) setOverId(roomId)
              }}
              onDrop={dropRoom}
              onDragEnd={() => {
                setDragId(null)
                setOverId(null)
              }}
              onOpenAdmin={openRoomAdmin}
            />
          ))}
        </section>

        {models.length > 0 ? (
          <section className="side-section-private">
            <div className="section-label section-label-row">
              <span>{t('nav.private')}</span>
              <button
                type="button"
                className="section-add"
                onClick={openPrivatePicker}
                title={t('nav.startPrivate')}
                aria-label={t('nav.startPrivate')}
              >
                <Plus size={13} />
              </button>
            </div>
            {filteredPrivate.map((chat) => (
              <PrivateItem key={chat.id} chat={chat} />
            ))}
            {filteredPrivate.length === 0 && !query ? (
              <div className="section-empty">
                {t('nav.noPrivate')} · 点击 + 开始
              </div>
            ) : null}
          </section>
        ) : null}

        {filteredPrivate.length === 0 && filteredRooms.length === 0 ? (
          <div className="empty-search">{t('nav.noResults')}</div>
        ) : null}
      </div>

      <div className="sidebar-bottom">
        <button
          type="button"
          className="new-room"
          onClick={openCreateRoom}
        >
          <Plus size={15} />
          {t('nav.newRoom')}
        </button>
        <div className="usage-card" title={usageTitle}>
          <div className="usage-row">
            <span>{t('nav.usage')}</span>
            <span className="usage-amount num">
              ¥{monthCost.toFixed(2)}
              <em> / ¥{monthlyBudgetCny}</em>
            </span>
          </div>
          <div className="usage-bar">
            <span
              className="usage-fill"
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <div className="usage-meta">
            <span>{budgetLabel} 预算</span>
            <span>
              {usageModels > 0
                ? `${usageModels} 个模型 · ${usageRequests} 次`
                : '暂无调用'}
            </span>
          </div>
        </div>
        <div className="local-row">
          <span className="dot ok" />
          本地模式 · 数据仅存本机
        </div>
      </div>
    </aside>
  )
}
