import { Info } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useAppStore } from '../stores/useAppStore'

export function Toast() {
  const toast = useAppStore((state) => state.toast)

  return (
    <div className="toast-layer" aria-live="polite">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            className="toast"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            <Info size={13} />
            <span>{toast.message}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
