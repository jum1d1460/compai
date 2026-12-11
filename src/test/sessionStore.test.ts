import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryStore } from '../store/useMemoryStore'
import { useSettingsStore } from '../store/useSettingsStore'
import type { SessionTurnInput, StudySession } from '../types/memory'
import { createFakeDrivePort } from './fixtures/storeHarness'

const TODAY = '2026-12-11'

const LEARNER: SessionTurnInput = {
  id: 'turn_1',
  role: 'learner',
  content: 'Hallo, ich habe gegangen.',
}

const COMPA: SessionTurnInput = {
  id: 'turn_1_reply',
  role: 'compa',
  content: 'Fast! Probemos otra vez.',
  corrections: [
    {
      original: 'ich habe gegangen',
      corrected: 'ich bin gegangen',
      tier: 'grammar',
      explanation: 'Verbos de movimiento usan sein.',
      explanation_locale: 'es',
    },
  ],
}

function makeStore(now = TODAY): ReturnType<typeof createMemoryStore> {
  return createMemoryStore({
    drive: createFakeDrivePort(),
    debounceMs: 0,
    now: () => now,
  })
}

async function loadedStore(now = TODAY): Promise<ReturnType<typeof createMemoryStore>> {
  const store = makeStore(now)
  await store.getState().loadLanguageMemory('de-DE')
  return store
}

function sessions(store: ReturnType<typeof createMemoryStore>): readonly StudySession[] {
  return store.getState().memory?.sessions ?? []
}

describe('appendSessionTurns', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('creates exactly one session for the date with learner and compa turns', async () => {
    const store = await loadedStore()
    expect(sessions(store)).toEqual([])

    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])

    const stored = sessions(store)
    expect(stored).toHaveLength(1)
    expect(stored[0]?.date).toBe(TODAY)
    expect(stored[0]?.id).toMatch(/^ses_/)
    expect(stored[0]?.turns).toEqual([LEARNER, COMPA])
  })

  it('appends later turns to the same date without a second session', async () => {
    const store = await loadedStore()
    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])
    store.getState().appendSessionTurns(TODAY, [
      { id: 'turn_2', role: 'learner', content: 'Guten Tag.' },
      { id: 'turn_2_reply', role: 'compa', content: 'Sehr gut!' },
    ])

    expect(sessions(store)).toHaveLength(1)
    expect(sessions(store)[0]?.turns.map((turn) => turn.id)).toEqual([
      'turn_1',
      'turn_1_reply',
      'turn_2',
      'turn_2_reply',
    ])
  })

  it('ignores duplicate turn ids and never duplicates a learner turn', async () => {
    const store = await loadedStore()
    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])
    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])

    expect(sessions(store)[0]?.turns).toHaveLength(2)
  })

  it('does nothing for an invalid date, an empty turn list, or an invalid turn', async () => {
    const store = await loadedStore()
    store.getState().appendSessionTurns('2026-02-30', [LEARNER])
    store.getState().appendSessionTurns(TODAY, [])
    store.getState().appendSessionTurns(TODAY, [
      { id: '', role: 'learner', content: 'Hallo' },
      { id: 'turn_bad', role: 'learner', content: '   ' },
    ])

    expect(sessions(store)).toEqual([])
  })

  it('does not create a session on load or on a ledger-only update', async () => {
    const store = await loadedStore()
    store.getState().applyTurnUpdates({
      new_errors: [
        { category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' },
      ],
      suggested_collocations: [],
    })

    expect(sessions(store)).toEqual([])
    expect(store.getState().memory?.error_ledger).toHaveLength(1)
  })

  it('keeps history isolated per target language', async () => {
    const store = await loadedStore()
    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])
    expect(sessions(store)).toHaveLength(1)

    await store.getState().loadLanguageMemory('fr-FR')

    expect(store.getState().activeTargetLang).toBe('fr-FR')
    expect(sessions(store)).toEqual([])
  })

  it('uses collision-resistant ids across independent stores', async () => {
    const first = await loadedStore()
    const second = await loadedStore()
    first.getState().appendSessionTurns(TODAY, [LEARNER])
    second.getState().appendSessionTurns(TODAY, [LEARNER])

    const firstId = sessions(first)[0]?.id
    const secondId = sessions(second)[0]?.id
    expect(firstId).toBeTruthy()
    expect(secondId).toBeTruthy()
    expect(firstId).not.toBe(secondId)
  })

  it('never mutates the previous memory record', async () => {
    const store = await loadedStore()
    const before = store.getState().memory
    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])
    const after = store.getState().memory

    expect(before).not.toBe(after)
    expect(before?.sessions).toEqual([])
    expect(after?.sessions).toHaveLength(1)
    expect(after?.error_ledger).toBe(before?.error_ledger)
  })

  it('persists the sessions field through the existing Drive save path', async () => {
    const drive = createFakeDrivePort()
    const store = createMemoryStore({
      drive,
      debounceMs: 0,
      now: () => TODAY,
    })
    await store.getState().loadLanguageMemory('de-DE')
    await store.getState().connectDrive({ accessToken: 'token' })

    store.getState().appendSessionTurns(TODAY, [LEARNER, COMPA])
    await store.getState().flushPendingSync()

    const saves = drive.calls.filter((call) => call.method === 'saveMemoryFile')
    expect(saves.length).toBeGreaterThan(0)
    expect(saves[saves.length - 1]?.memory?.sessions).toHaveLength(1)
    expect(saves[saves.length - 1]?.memory?.sessions[0]?.date).toBe(TODAY)
  })
})
