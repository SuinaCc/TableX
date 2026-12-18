import { AnimatePresence, MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { CreateRoomSheet } from './components/CreateRoomSheet'
import { Inspector } from './components/Inspector'
import { InviteMemberSheet } from './components/InviteMemberSheet'
import { PrivateChatSheet } from './components/PrivateChatSheet'
import { PrivateChatView } from './components/PrivateChatView'
import { RoomAdminSheet } from './components/RoomAdminSheet'
import { RoomView } from './components/RoomView'
import { SettingsSheet } from './components/SettingsSheet'
import { Sidebar } from './components/Sidebar'
import { TaskSheet } from './components/TaskSheet'
import { TitleBar } from './components/TitleBar'
import { Toast } from './components/Toast'
import { useShortcuts } from './hooks/useShortcuts'
import { useTheme } from './hooks/useTheme'
import { t } from './i18n/zh'
import { isTauriRuntime } from './services/platform'
import { useAppStore } from './stores/useAppStore'
import { useChatStore } from './stores/useChatStore'
import { useProviderStore } from './stores/useProviderStore'
import { useUsageStore } from './stores/useUsageStore'

export default function App() {
  useTheme()
  useShortcuts()

  useEffect(() => {
    useProviderStore.getState().refreshDefaultMembers()
    if (isTauriRuntime()) {
      document.documentElement.dataset.runtime = 'tauri'
      void useProviderStore.getState().hydrateSecrets()
      void useChatStore.getState().hydrate()
    }
    void useUsageStore.getState().refresh()
    void useAppStore.getState().loadAutoStart()
    void useAppStore.getState().autoCheckUpdates()
    void (async () => {
      await useAppStore.getState().hydrateRooms()
      await useAppStore.getState().hydrateRoom()
      void useAppStore.getState().refreshHistory()
    })()
  }, [])

  // 最大化时去掉窗口圆角，避免屏幕四角露出桌面。
  useEffect(() => {
    if (!isTauriRuntime()) return
    let disposed = false
    let unlisten: (() => void) | undefined
    let syncTimer: number | undefined
    void (async () => {
      const { getCurrentWindow } = await import('@tauri-apps/api/window')
      const current = getCurrentWindow()
      const sync = async () => {
        try {
          const maximized = await current.isMaximized()
          document.documentElement.dataset.maximized = String(maximized)
        } catch {
          // 窗口销毁过程中查询可能失败，忽略即可。
        }
      }
      // 拖动缩放时事件很密集，节流后再查询窗口状态。
      const scheduleSync = () => {
        if (syncTimer) window.clearTimeout(syncTimer)
        syncTimer = window.setTimeout(() => {
          syncTimer = undefined
          void sync()
        }, 150)
      }
      await sync()
      const stop = await current.onResized(scheduleSync)
      if (disposed) stop()
      else unlisten = stop
    })()
    return () => {
      disposed = true
      if (syncTimer) window.clearTimeout(syncTimer)
      unlisten?.()
    }
  }, [])

  const view = useAppStore((state) => state.view)
  const inspectorOpen = useAppStore((state) => state.inspectorOpen)
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const reduceMotion = useAppStore((state) => state.reduceMotion)
  const runStatus = useAppStore((state) => state.runStatus)

  useEffect(() => {
    if (runStatus !== 'running') return
    const timer = window.setInterval(() => {
      useAppStore.getState().tickElapsed()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [runStatus])

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="app-frame">
        <div className="app-window">
          <TitleBar />
          <div className="app-body">
            <Sidebar />
            <main className="main">
              {view.kind === 'room' ? <RoomView /> : <PrivateChatView />}
            </main>
            <AnimatePresence>
              {view.kind === 'room' && inspectorOpen ? (
                <Inspector key="inspector" />
              ) : null}
            </AnimatePresence>
            {/* Narrow layouts turn the inspector into a drawer; the scrim makes
                it obvious the panel is temporary and dismisses it on click. */}
            {view.kind === 'room' && inspectorOpen ? (
              <button
                type="button"
                className="inspector-scrim"
                aria-label={t('inspector.close')}
                tabIndex={-1}
                onClick={() => setInspectorOpen(false)}
              />
            ) : null}
          </div>
        </div>

        <CommandPalette />
        <SettingsSheet />
        <TaskSheet />
        <CreateRoomSheet />
        <PrivateChatSheet />
        <InviteMemberSheet />
        <RoomAdminSheet />
        <Toast />
      </div>
    </MotionConfig>
  )
}
