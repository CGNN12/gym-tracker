import {
  ArrowDownToLine,
  ArrowShapeTurnUpRight,
  ArrowsRotateRight,
  CircleCheck,
  FileArrowUp,
  TriangleExclamation,
} from '@gravity-ui/icons'
import { Button, Input, Label, TextField } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { Page } from '../components/Page'
import {
  backupFile,
  BackupError,
  createBackup,
  parseBackup,
  restoreBackup,
  summarize,
  type Backup,
  type BackupSummary,
} from '../db/backup'
import { getActiveSession } from '../db/sessions'
import { formatDaysAgo, formatNumber } from '../lib/format'
import { fadeUp, pressScale, spring } from '../lib/motion'
import { requestFullSync, signIn, signOut, sync, useSyncState } from '../sync/sync'

/** When the last backup was exported, per device. Only a reminder, so browser storage is enough. */
const LAST_BACKUP_KEY = 'gym-tracker:lastBackupAt'

function readLastBackup(): number | null {
  try {
    const v = Number(localStorage.getItem(LAST_BACKUP_KEY))
    return v > 0 ? v : null
  } catch {
    return null
  }
}

function writeLastBackup(at: number) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(at))
  } catch {
    // Storage blocked: the reminder just won't update.
  }
}

/**
 * Sharing a file (to Drive, WhatsApp, mail…) needs Web Share with files: HTTPS and a supporting
 * browser. canShare() doesn't check the file type (Chrome only does that inside share()), so the
 * shared backup is a .txt file, a type Chrome allows (see BackupFileKind).
 */
const canShareFiles = (() => {
  try {
    return !!navigator.canShare?.({ files: [new File(['{}'], 'test.txt', { type: 'text/plain' })] })
  } catch {
    return false
  }
})()

/** Saves a file to the device (Downloads on Android). */
function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  // Give the browser time to start the download before the URL is released.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

type Mode = 'backup' | 'restore'

type Picked =
  | { kind: 'ready'; backup: Backup; summary: BackupSummary }
  | { kind: 'error'; message: string }
  | { kind: 'restored'; summary: BackupSummary }

/**
 * Settings: cloud sync (sign-in) and backup files. The data lives on this phone; the
 * cloud copy is for the coach agent to read, the backup file for keeping it safe.
 * The backup card has a Backup / Restore switch; the card stays put, only its contents change.
 */
export function SettingsPage() {
  const hasActiveWorkout = useLiveQuery(async () => !!(await getActiveSession()))
  const [mode, setMode] = useState<Mode>('backup')
  const [lastBackupAt, setLastBackupAt] = useState(readLastBackup)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [restoring, setRestoring] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  function switchMode(next: Mode) {
    if (next === mode) return
    setMode(next)
    // Leaving a side clears its messages, so coming back always starts clean.
    setExportError(null)
    if (!restoring) setPicked(null)
  }

  async function exportBackup(share: boolean) {
    setExporting(true)
    setExportError(null)
    let backup
    try {
      backup = await createBackup()
    } catch {
      setExportError("Couldn't create the backup. Try again.")
      setExporting(false)
      return
    }
    try {
      if (share) {
        try {
          await navigator.share({ files: [backupFile(backup, 'txt')] })
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') return // closed the share sheet
          setExportError("Couldn't share. Use Download instead.")
          return
        }
      } else {
        downloadFile(backupFile(backup))
      }
      writeLastBackup(backup.exportedAt)
      setLastBackupAt(backup.exportedAt)
      navigator.vibrate?.(15)
    } finally {
      setExporting(false)
    }
  }

  async function onFileChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires a change
    if (!file) return
    try {
      const backup = parseBackup(await file.text())
      setPicked({ kind: 'ready', backup, summary: summarize(backup) })
    } catch (err) {
      setPicked({ kind: 'error', message: err instanceof BackupError ? err.message : "Couldn't read this file." })
    }
  }

  async function restore(backup: Backup) {
    setRestoring(true)
    try {
      await restoreBackup(backup)
      // The cloud now gets the restored data, ids reused or not.
      requestFullSync()
      void sync()
      setPicked({ kind: 'restored', summary: summarize(backup) })
      navigator.vibrate?.([15, 60, 15])
    } catch (err) {
      setPicked({ kind: 'error', message: err instanceof BackupError ? err.message : "Couldn't restore. Nothing was changed." })
    } finally {
      setRestoring(false)
    }
  }

  return (
    <Page title="Settings">
      <AccountSection />

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Data</h2>
        <div className="flex flex-col gap-4 rounded-3xl bg-surface p-5">
          <ModeSwitch value={mode} onChange={switchMode} />

          {/* Both sides share one grid cell, so the card is always as tall as the taller one
              and doesn't move when switching; only the text and buttons inside slide and fade. */}
          <div className="grid">
            <Pane id="backup" mode={mode}>
              <p className="text-muted">
                Your data lives on this phone. Save a backup now and then and keep it somewhere safe, like Google
                Drive.
              </p>
              <p className="text-sm">
                <span className="text-muted">Last backup: </span>
                <span className="font-semibold">{lastBackupAt ? formatDaysAgo(lastBackupAt) : 'never'}</span>
              </p>
              <div className="flex gap-2">
                <Button className="flex-1" isDisabled={exporting} onPress={() => exportBackup(false)}>
                  <ArrowDownToLine aria-hidden />
                  Download backup
                </Button>
                {canShareFiles && (
                  <Button
                    variant="secondary"
                    isIconOnly
                    aria-label="Share backup"
                    isDisabled={exporting}
                    onPress={() => exportBackup(true)}
                  >
                    <ArrowShapeTurnUpRight aria-hidden />
                  </Button>
                )}
              </div>
              <AnimatePresence initial={false}>
                {exportError && (
                  <Reveal key="export-error">
                    <Notice tone="danger">{exportError}</Notice>
                  </Reveal>
                )}
              </AnimatePresence>
            </Pane>

            <Pane id="restore" mode={mode}>
              <p className="text-muted">
                Bring your data back from a backup file, for example on a new phone or after clearing the app's data.
              </p>
              <p className="text-sm text-muted">
                {hasActiveWorkout ? 'Finish or cancel your workout first.' : 'Everything on this phone will be replaced.'}
              </p>
              <input ref={fileInput} type="file" accept=".json,.txt,application/json,text/plain" onChange={onFileChosen} className="hidden" />
              <Button
                variant="secondary"
                className="w-full"
                isDisabled={hasActiveWorkout !== false || restoring}
                onPress={() => fileInput.current?.click()}
              >
                <FileArrowUp aria-hidden />
                Choose backup file
              </Button>

              <AnimatePresence initial={false} mode="popLayout">
                {picked?.kind === 'ready' && (
                  <Reveal key={`ready-${picked.summary.exportedAt}`}>
                    <div className="flex flex-col gap-3 rounded-2xl bg-surface-secondary p-4">
                      <div>
                        <p className="font-semibold">Backup from {formatDate(picked.summary.exportedAt)}</p>
                        <p className="text-sm text-muted">{contents(picked.summary)}</p>
                      </div>
                      <ConfirmDeleteButton
                        label="Replace all data"
                        className="w-full"
                        onConfirm={() => restore(picked.backup)}
                      />
                      <Button variant="ghost" isDisabled={restoring} onPress={() => setPicked(null)}>
                        Cancel
                      </Button>
                    </div>
                  </Reveal>
                )}
                {picked?.kind === 'error' && (
                  <Reveal key={`error-${picked.message}`}>
                    <Notice tone="danger">{picked.message}</Notice>
                  </Reveal>
                )}
                {picked?.kind === 'restored' && (
                  <Reveal key="restored">
                    <Notice tone="success">Restored: {contents(picked.summary)}.</Notice>
                  </Reveal>
                )}
              </AnimatePresence>
            </Pane>
          </div>
        </div>
      </motion.section>
    </Page>
  )
}

/**
 * Cloud sync: a sign-in form, or (signed in) the account, when it last synced, Sync now
 * and Sign out. There's no sign-up: the only account was made in the Supabase dashboard.
 */
function AccountSection() {
  const { email, lastSyncedAt, syncing, error } = useSyncState()
  const [form, setForm] = useState({ email: '', password: '' })
  const [signingIn, setSigningIn] = useState(false)
  const [signInError, setSignInError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSigningIn(true)
    setSignInError(null)
    const message = await signIn(form.email, form.password)
    setSigningIn(false)
    if (message) setSignInError(message)
    else setForm({ email: '', password: '' })
  }

  return (
    <motion.section variants={fadeUp} className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Cloud sync</h2>
      <div className="rounded-3xl bg-surface p-5">
        {/* undefined = the saved sign-in isn't read yet (only for a moment after the app opens). */}
        <AnimatePresence initial={false} mode="wait">
          {email === null && (
            <motion.form
              key="signed-out"
              {...swap}
              onSubmit={submit}
              className="flex flex-col gap-4"
            >
              <p className="text-muted">Sign in to keep a copy of your workouts in the cloud.</p>
              <TextField
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(v) => setForm((f) => ({ ...f, email: v }))}
              >
                <Label>Email</Label>
                <Input />
              </TextField>
              <TextField
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(v) => setForm((f) => ({ ...f, password: v }))}
              >
                <Label>Password</Label>
                <Input />
              </TextField>
              <Button type="submit" className="w-full" isDisabled={signingIn || !form.email || !form.password}>
                {signingIn ? 'Signing in…' : 'Sign in'}
              </Button>
              <AnimatePresence initial={false}>
                {signInError && (
                  <Reveal key="sign-in-error">
                    <Notice tone="danger">{signInError}</Notice>
                  </Reveal>
                )}
              </AnimatePresence>
            </motion.form>
          )}
          {email && (
            <motion.div key="signed-in" {...swap} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <p className="min-w-0 flex-1 truncate">
                  <span className="text-muted">Signed in as </span>
                  <span className="font-semibold">{email}</span>
                </p>
                {/* A thin red badge rather than a full button: rarely needed, and it shouldn't compete with Sync now. */}
                <motion.button
                  type="button"
                  onClick={() => void signOut()}
                  whileTap={{ scale: pressScale }}
                  className="shrink-0 rounded-full border border-danger px-3 py-1 text-xs font-semibold text-danger-soft-foreground"
                >
                  Sign out
                </motion.button>
              </div>
              <p className="text-sm">
                <span className="text-muted">Last synced: </span>
                <span className="font-semibold">
                  {syncing ? 'syncing…' : lastSyncedAt ? `${formatDaysAgo(lastSyncedAt)} · ${formatTime(lastSyncedAt)}` : 'never'}
                </span>
              </p>
              <AnimatePresence initial={false}>
                {error && !syncing && (
                  <Reveal key="sync-error">
                    <Notice tone="danger">{error}</Notice>
                  </Reveal>
                )}
              </AnimatePresence>
              <Button variant="secondary" className="w-full" isDisabled={syncing} onPress={() => void sync()}>
                <ArrowsRotateRight aria-hidden className={syncing ? 'animate-spin' : undefined} />
                Sync now
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  )
}

/** Signed out ↔ signed in: the old side fades out, then the new one fades up. */
const swap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
} as const

const MODES: { value: Mode; label: string }[] = [
  { value: 'backup', label: 'Backup' },
  { value: 'restore', label: 'Restore' },
]

/**
 * Two-way segmented switch. The green highlight is one shared element (`layoutId`), so it
 * slides between the halves like the tab bar. Black text on green = 9.2:1.
 */
function ModeSwitch({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  const layoutId = useId()
  return (
    <div role="tablist" aria-label="Backup or restore" className="grid grid-cols-2 rounded-full bg-background p-1">
      {MODES.map((m) => {
        const selected = m.value === value
        return (
          <motion.button
            key={m.value}
            type="button"
            role="tab"
            id={`settings-tab-${m.value}`}
            aria-selected={selected}
            aria-controls={`settings-pane-${m.value}`}
            onClick={() => onChange(m.value)}
            whileTap={{ scale: pressScale }}
            className={`relative rounded-full py-2 text-sm font-semibold transition-colors duration-200 ${
              selected ? 'text-accent-foreground' : 'text-foreground'
            }`}
          >
            {selected && (
              <motion.span layoutId={layoutId} className="absolute inset-0 rounded-full bg-accent" transition={spring.snappy} />
            )}
            <span className="relative">{m.label}</span>
          </motion.button>
        )
      })}
    </div>
  )
}

/**
 * One side of the card. Both sides stay mounted in the same grid cell; the hidden one is
 * faded out, shifted towards its own side and made `inert` (no taps, no focus, no screen reader).
 */
function Pane({ id, mode, children }: { id: Mode; mode: Mode; children: ReactNode }) {
  const active = id === mode
  // Backup sits left of Restore, so it leaves to the left and Restore to the right.
  const offset = id === 'backup' ? -24 : 24
  return (
    <motion.div
      role="tabpanel"
      id={`settings-pane-${id}`}
      aria-labelledby={`settings-tab-${id}`}
      inert={!active}
      initial={false}
      // The leaving side clears out quickly before the new one slides in, so the two never
      // blend into each other (overlapping text and buttons looked muddy mid-switch).
      animate={
        active
          ? { opacity: 1, x: 0, transition: { ...spring.snappy, delay: 0.1 } }
          : { opacity: 0, x: offset, transition: { duration: 0.12, ease: 'easeIn' } }
      }
      className="col-start-1 row-start-1 flex flex-col gap-3"
    >
      {children}
    </motion.div>
  )
}

/** Fades in while its height opens (and closes on the way out), so the card grows smoothly. */
function Reveal({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={spring.snappy}
      className="overflow-hidden"
    >
      {children}
    </motion.div>
  )
}

function Notice({ tone, children }: { tone: 'success' | 'danger'; children: ReactNode }) {
  const Icon = tone === 'success' ? CircleCheck : TriangleExclamation
  return (
    <p
      role="status"
      className={`flex items-start gap-2 text-sm ${
        tone === 'success' ? 'text-accent-soft-foreground' : 'text-danger-soft-foreground'
      }`}
    >
      <motion.span
        initial={{ scale: 0.4 }}
        animate={{ scale: 1 }}
        transition={tone === 'success' ? spring.bouncy : spring.snappy}
        className="mt-px flex shrink-0"
      >
        <Icon aria-hidden className="size-4" />
      </motion.span>
      <span>{children}</span>
    </p>
  )
}

const formatTime = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const formatDate = (at: number) =>
  `${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${formatTime(at)}`

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`

/** e.g. "4 templates · 23 workouts · 108 exercises" */
const contents = (s: BackupSummary) =>
  `${plural(s.workouts, 'template')} · ${plural(s.sessions, 'workout')} · ${plural(s.exercises, 'exercise')}`
