import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getAgent } from '../data/cast'
import {
  MAX_AGENDA_ROUNDS,
  MIN_AGENDA_ROUNDS,
  SPEAKERS_LABEL,
} from '../data/agenda'
import type { Agenda, AgendaRound, AgendaSpeakers } from '../types'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

function roundId(): string {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function AgendaEditor() {
  const agenda = useAppStore((state) => state.agenda)
  const roomMembers = useAppStore((state) => state.roomMembers)
  const running = useAppStore((state) => state.runStatus === 'running')
  const updateAgenda = useAppStore((state) => state.updateAgenda)
  const resetAgenda = useAppStore((state) => state.resetAgenda)
  const models = useProviderStore((state) => state.models)
  const [openId, setOpenId] = useState<string | null>(null)
  const [armedRound, setArmedRound] = useState<string | null>(null)
  const [armedReset, setArmedReset] = useState(false)

  // Armed confirmations fall back to their safe state after a short pause.
  useEffect(() => {
    if (!armedRound && !armedReset) return
    const timer = window.setTimeout(() => {
      setArmedRound(null)
      setArmedReset(false)
    }, 3200)
    return () => window.clearTimeout(timer)
  }, [armedRound, armedReset])

  const members = roomMembers.flatMap((id) =>
    models.filter((entry) => entry.id === id),
  )

  const commit = (rounds: AgendaRound[]): void => {
    updateAgenda({ version: 1, rounds } as Agenda)
  }

  const patchRound = (id: string, patch: Partial<AgendaRound>): void => {
    commit(
      agenda.rounds.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    )
  }

  const addRound = (): void => {
    if (agenda.rounds.length >= MAX_AGENDA_ROUNDS) return
    const deliverIndex = agenda.rounds.length - 1
    const next: AgendaRound[] = [
      ...agenda.rounds.slice(0, deliverIndex),
      {
        id: roundId(),
        title: `第 ${agenda.rounds.length} 轮`,
        instruction: '请基于任务目标与前面的讨论，给出你的观点与理由。',
        speakers: 'all',
        targets: [],
        deliver: false,
      },
      ...agenda.rounds.slice(deliverIndex),
    ]
    commit(next)
  }

  const removeRound = (id: string): void => {
    if (agenda.rounds.length <= MIN_AGENDA_ROUNDS) return
    if (armedRound !== id) {
      setArmedRound(id)
      setArmedReset(false)
      return
    }
    setArmedRound(null)
    commit(agenda.rounds.filter((item) => item.id !== id))
  }

  const resetToDefault = (): void => {
    if (!armedReset) {
      setArmedReset(true)
      setArmedRound(null)
      return
    }
    setArmedReset(false)
    resetAgenda()
  }

  const toggleTarget = (round: AgendaRound, id: string): void => {
    const has = round.targets.includes(id)
    patchRound(round.id, {
      targets: has
        ? round.targets.filter((value) => value !== id)
        : [...round.targets, id],
    })
  }

  return (
    <div className="inspector-section">
      <div className="inspector-label-row">
        <span className="inspector-label">议程 · {agenda.rounds.length} 轮</span>
        <button
          type="button"
          className={`text-btn${armedReset ? ' is-armed' : ''}`}
          onClick={resetToDefault}
          disabled={running}
          title={armedReset ? '再点一次恢复默认议程' : '恢复模板默认议程'}
        >
          <RotateCcw size={11} />
          {armedReset ? '确认恢复' : '恢复默认'}
        </button>
      </div>

      {agenda.rounds.map((round, index) => {
        const isDeliver = round.deliver
        const open = openId === round.id
        const armed = armedRound === round.id
        return (
          <div className={`agenda-round${isDeliver ? ' is-deliver' : ''}`} key={round.id}>
            <div className="agenda-round-head">
              <button
                type="button"
                className="agenda-round-toggle"
                onClick={() => setOpenId(open ? null : round.id)}
                aria-expanded={open}
              >
                <span className="agenda-round-index">{index + 1}</span>
                <span className="agenda-round-title">
                  {round.title}
                  {isDeliver ? <span className="agenda-badge">交付</span> : null}
                </span>
                {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
              {!isDeliver && agenda.rounds.length > MIN_AGENDA_ROUNDS ? (
                <button
                  type="button"
                  className={`member-action is-danger${armed ? ' is-armed' : ''}`}
                  onClick={() => removeRound(round.id)}
                  disabled={running}
                  title={armed ? '再点一次确认删除' : '删除此轮'}
                  aria-label={armed ? '确认删除此轮' : '删除此轮'}
                >
                  {armed ? '确认删除' : <Trash2 size={11} />}
                </button>
              ) : null}
            </div>

            {open ? (
              <div className="agenda-round-body">
                <label className="provider-field">
                  <span className="provider-field-label">标题</span>
                  <input
                    value={round.title}
                    disabled={running}
                    maxLength={40}
                    onChange={(event) =>
                      patchRound(round.id, { title: event.target.value })
                    }
                  />
                </label>

                {!isDeliver ? (
                  <div className="provider-field">
                    <span className="provider-field-label">发言者</span>
                    <div className="agenda-speakers">
                      {(['host', 'all', 'selected'] as AgendaSpeakers[]).map(
                        (mode) => (
                          <button
                            key={mode}
                            type="button"
                            disabled={running}
                            aria-pressed={round.speakers === mode}
                            className={`seg-btn${round.speakers === mode ? ' is-active' : ''}`}
                            onClick={() => patchRound(round.id, { speakers: mode })}
                          >
                            {SPEAKERS_LABEL[mode]}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ) : null}

                {!isDeliver && round.speakers === 'selected' ? (
                  <div className="agenda-targets">
                    {members.map((entry) => {
                      const selected = round.targets.includes(entry.id)
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          disabled={running}
                          aria-pressed={selected}
                          className={`agenda-target${selected ? ' is-selected' : ''}`}
                          onClick={() => toggleTarget(round, entry.id)}
                        >
                          <Avatar author={entry.id} size="xs" />
                          <span>{getAgent(entry.id).name}</span>
                        </button>
                      )
                    })}
                    {members.length === 0 ? (
                      <span className="member-empty">暂无成员</span>
                    ) : null}
                  </div>
                ) : null}

                <label className="provider-field">
                  <span className="provider-field-label">
                    {isDeliver ? '交付指令' : '本轮指令'}
                  </span>
                  <textarea
                    rows={4}
                    value={round.instruction}
                    disabled={running}
                    maxLength={2000}
                    onChange={(event) =>
                      patchRound(round.id, { instruction: event.target.value })
                    }
                  />
                </label>
              </div>
            ) : null}
          </div>
        )
      })}

      {agenda.rounds.length < MAX_AGENDA_ROUNDS ? (
        <button
          type="button"
          className="agenda-add"
          onClick={addRound}
          disabled={running}
        >
          <Plus size={12} />
          添加一轮（在交付前）
        </button>
      ) : null}
    </div>
  )
}
