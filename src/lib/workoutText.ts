import type { Exercise, Session } from '../db/types'
import { formatMinutes, formatNumber, formatSetResult } from './format'
import { sessionTotals, workingSets } from './sessionStats'

const DIVIDER = '---------------'

/**
 * A finished workout as plain text, for pasting into notes or a chat:
 *
 *   Pull
 *   Tue, Sep 29, 2026 · 18:30 · 48 min
 *   6 exercises · 18 sets · 4,320 kg
 *
 *   1. Lat Pulldown (Cable) · 3 sets
 *   W 50 kg × 8
 *   85 kg × 13 · RIR 1
 *   Note: Left shoulder felt tight
 *   ---------------
 *   2. Plank (Bodyweight) · 2 sets
 *   1:00
 *   0:45
 *   ---------------
 *   3. Face Pull (Cable) · Not done
 *   ---------------
 *   4. …
 *
 * Totals and set counts skip warm-ups, like everywhere else; RIR and the note only appear when they were typed.
 * The exercise count in the header only counts exercises with a completed set.
 */
export function workoutText(session: Session, exercisesById: Map<number, Exercise>): string {
  const started = new Date(session.startedAt)
  const date = started.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  const time = started.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const totals = sessionTotals(session)
  const count = session.exercises.filter((e) => e.sets.length > 0).length

  const header = [
    session.workoutName,
    `${date} · ${time} · ${formatMinutes(totals.durationMs)}`,
    `${count} ${count === 1 ? 'exercise' : 'exercises'} · ${totals.sets} ${totals.sets === 1 ? 'set' : 'sets'} · ${formatNumber(totals.volume)} kg`,
  ].join('\n')

  const blocks = session.exercises.map((e, i) => {
    const exercise = exercisesById.get(e.exerciseId)
    const name = exercise ? `${exercise.name} (${exercise.equipment})` : 'Deleted exercise'
    const working = workingSets(e.sets).length
    const lines = e.sets.map((s) => {
      let line = formatSetResult(s)
      if (s.warmup) line = `W ${line}`
      if (s.rir != null) line += ` · RIR ${s.rir}`
      return line
    })
    if (e.note) lines.push(`Note: ${e.note}`)
    const result = e.sets.length === 0 ? 'Not done' : `${working} ${working === 1 ? 'set' : 'sets'}`
    return [`${i + 1}. ${name} · ${result}`, ...lines].join('\n')
  })

  return `${header}\n\n${blocks.join(`\n${DIVIDER}\n`)}`
}

/**
 * Copies text to the clipboard. The Clipboard API needs HTTPS (or localhost); on plain http
 * (testing on the phone over Wi-Fi) it falls back to the old hidden-textarea copy.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '') // no keyboard popping up
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      area.remove()
    }
  }
}
