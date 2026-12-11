import { describe, expect, it } from 'vitest'
import { buildVoiceDebriefPrompt } from '../services/promptBuilder'
import { isMemoryUpdates } from '../types/llm'
import { makeMemory } from './fixtures/memoryFixture'

describe('buildVoiceDebriefPrompt', () => {
  it('is deterministic and carries the transcript and memory context', () => {
    const memory = makeMemory()
    const transcript = 'Ich habe gestern ein Foto gemacht.'
    const first = buildVoiceDebriefPrompt(memory, transcript)
    const second = buildVoiceDebriefPrompt(memory, transcript)
    expect(first).toBe(second)
    expect(first).toContain('de-DE')
    expect(first).toContain(transcript)
    expect(first).toContain('new_errors')
    expect(first).not.toContain('openai')
  })

  it('rejects an empty transcript', () => {
    expect(() => buildVoiceDebriefPrompt(makeMemory(), '   ')).toThrowError(
      /invalid_voice_transcript/,
    )
  })
})

describe('isMemoryUpdates', () => {
  it('accepts a valid updates payload', () => {
    expect(
      isMemoryUpdates({
        new_errors: [{ category: 'grammar', pattern: 'a', correction: 'b' }],
        suggested_collocations: [{ expression: 'c', meaning: 'd' }],
      }),
    ).toBe(true)
  })

  it('rejects an unknown category or an empty field', () => {
    expect(
      isMemoryUpdates({
        new_errors: [{ category: 'unknown', pattern: 'a', correction: 'b' }],
        suggested_collocations: [],
      }),
    ).toBe(false)
    expect(
      isMemoryUpdates({
        new_errors: [],
        suggested_collocations: [{ expression: 'c', meaning: '' }],
      }),
    ).toBe(false)
  })
})
