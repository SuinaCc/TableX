import { normalizeAgenda } from '../data/agenda'
import type { Agenda, AgentId } from '../types'

const AGENDA_KEY = 'tablex.room.agendas.v1'

function readAll(): Record<string, unknown> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(AGENDA_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function writeAll(value: Record<string, unknown>): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(AGENDA_KEY, JSON.stringify(value))
  } catch {
    // Storage may be full or disabled; the in-memory agenda still works.
  }
}

/**
 * Load a room's agenda. `null` means the room has no saved agenda yet, so the
 * caller should seed one from the room template (never from a stale default).
 */
export async function loadRoomAgenda(
  roomId: string,
  members: AgentId[] = [],
): Promise<Agenda | null> {
  const all = readAll()
  const stored = all[roomId]
  if (stored === undefined || stored === null) return null
  return normalizeAgenda(stored, members)
}

/** Persist a room's agenda. */
export async function saveRoomAgenda(roomId: string, agenda: Agenda): Promise<void> {
  const all = readAll()
  all[roomId] = normalizeAgenda(agenda)
  writeAll(all)
}

export async function deleteRoomAgenda(roomId: string): Promise<void> {
  const all = readAll()
  delete all[roomId]
  writeAll(all)
}
