import { Check, ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type SelectOption = {
  value: string
  label: string
}

type SelectProps = {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  label: string
  disabled?: boolean
  className?: string
}

type Position = {
  top: number
  left: number
  width: number
  maxHeight: number
}

/**
 * Select-only combobox with a portalled listbox. The portal keeps the popover
 * from being clipped by the collapsible provider card, and the trigger keeps
 * focus so keyboard users never tab into the option list.
 */
export function Select({
  value,
  options,
  onChange,
  label,
  disabled = false,
  className = '',
}: SelectProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [position, setPosition] = useState<Position | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const baseId = useId()
  const listId = `${baseId}-list`

  const selected = options.find((option) => option.value === value)
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  const place = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 4
    const margin = 8
    const wanted = Math.min(260, options.length * 30 + 8)
    const below = window.innerHeight - rect.bottom - gap - margin
    const above = rect.top - gap - margin
    const flip = below < Math.min(wanted, 150) && above > below
    const maxHeight = Math.max(
      96,
      Math.min(wanted, flip ? above : below),
    )
    const width = Math.min(
      Math.max(rect.width, 156),
      window.innerWidth - margin * 2,
    )
    const left = Math.min(
      Math.max(margin, rect.left),
      Math.max(margin, window.innerWidth - width - margin),
    )
    setPosition({
      top: flip ? rect.top - gap - maxHeight : rect.bottom + gap,
      left,
      width,
      maxHeight,
    })
  }, [options.length])

  const openList = useCallback(() => {
    if (disabled || options.length === 0) return
    setActive(selectedIndex)
    place()
    setOpen(true)
  }, [disabled, options.length, place, selectedIndex])

  const closeList = (focusTrigger = false): void => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }

  const pick = (next: string): void => {
    onChange(next)
    closeList(true)
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      if (
        triggerRef.current?.contains(target) ||
        listRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }
    const reposition = (): void => place()
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${active}"]`,
    )
    node?.scrollIntoView({ block: 'nearest' })
  }, [open, active, position])

  const optionId = (index: number): string => `${baseId}-option-${index}`

  const handleKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
  ): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openList()
        return
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => {
        if (options.length === 0) return 0
        return (current + delta + options.length) % options.length
      })
      return
    }
    if (!open) return
    if (event.key === 'Home') {
      event.preventDefault()
      setActive(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      setActive(Math.max(0, options.length - 1))
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const option = options[active]
      if (option) pick(option.value)
    }
  }

  return (
    <div className={`select ${className}${open ? ' is-open' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        className="select-trigger"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={label}
        disabled={disabled}
        onClick={() => (open ? closeList() : openList())}
        onKeyDown={handleKeyDown}
      >
        <span className={`select-value${selected ? '' : ' is-empty'}`}>
          {selected?.label ?? ''}
        </span>
        <ChevronDown size={13} className="select-caret" />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && position ? (
            <motion.div
              ref={listRef}
              id={listId}
              className="select-pop"
              role="listbox"
              aria-label={label}
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: position.maxHeight,
              }}
              initial={{ opacity: 0, y: -4, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -3, scale: 0.99 }}
              transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {options.map((option, index) => {
                const isSelected = option.value === value
                return (
                  <button
                    key={option.value}
                    id={optionId(index)}
                    data-index={index}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={-1}
                    className={`select-option${
                      index === active ? ' is-active' : ''
                    }${isSelected ? ' is-selected' : ''}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(option.value)}
                  >
                    <span className="select-option-label">{option.label}</span>
                    {isSelected ? <Check size={12} /> : null}
                  </button>
                )
              })}
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}
