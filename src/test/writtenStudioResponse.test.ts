import { describe, expect, it } from 'vitest'
import { isWrittenStudioResponse } from '../types/llm'

type MinimalResponse = {
  reply?: unknown
  corrections?: unknown
  memory_updates?: unknown
}

function validResponse(): MinimalResponse {
  return {
    reply: 'Guten Tag!',
    corrections: [],
    memory_updates: { new_errors: [], suggested_collocations: [] },
  }
}

describe('isWrittenStudioResponse — top level', () => {
  it('accepts a minimal valid object with empty arrays', () => {
    expect(isWrittenStudioResponse(validResponse())).toBe(true)
  })

  it.each([
    ['null', null],
    ['array', []],
    ['string', 'reply'],
    ['number', 42],
    ['boolean', true],
  ])('rejects %s', (_label, value) => {
    expect(isWrittenStudioResponse(value)).toBe(false)
  })

  it.each([['missing', undefined], ['empty', ''], ['whitespace', '   ']])(
    'rejects a %s reply',
    (_label, reply) => {
      const value = validResponse()
      value.reply = reply
      expect(isWrittenStudioResponse(value)).toBe(false)
    },
  )

  it('rejects a missing reply', () => {
    const value = validResponse()
    delete value.reply
    expect(isWrittenStudioResponse(value)).toBe(false)
  })

  it.each([['missing', undefined], ['non-array', 'nope'], ['object', {}]])(
    'rejects %s corrections',
    (_label, corrections) => {
      const value = validResponse()
      value.corrections = corrections
      expect(isWrittenStudioResponse(value)).toBe(false)
    },
  )

  it.each([
    ['missing', undefined],
    ['null', null],
    ['string', 'nope'],
    ['array', []],
  ])('rejects %s memory_updates', (_label, memoryUpdates) => {
    const value = validResponse()
    value.memory_updates = memoryUpdates
    expect(isWrittenStudioResponse(value)).toBe(false)
  })
})

function correction(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    original: 'ich habe gegangen',
    corrected: 'ich bin gegangen',
    tier: 'grammar',
    explanation: 'El verbo de movimiento usa sein.',
    ...overrides,
  }
}

function updates(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    new_errors: [{ category: 'grammar', pattern: 'habe gegangen', correction: 'bin gegangen' }],
    suggested_collocations: [{ expression: 'ins Kino gehen', meaning: 'ir al cine' }],
    ...overrides,
  }
}

function withCorrections(corrections: unknown): Record<string, unknown> {
  return { ...validResponse(), corrections }
}

function withUpdates(memoryUpdates: unknown): Record<string, unknown> {
  return { ...validResponse(), memory_updates: memoryUpdates }
}

describe('isWrittenStudioResponse — corrections matrix', () => {
  it('accepts a fully populated response', () => {
    expect(
      isWrittenStudioResponse({
        ...validResponse(),
        corrections: [correction()],
        memory_updates: updates(),
      }),
    ).toBe(true)
  })

  it.each([
    ['missing original', { corrected: 'b', tier: 'grammar', explanation: 'c' }],
    ['non-string original', { original: 42, corrected: 'b', tier: 'grammar', explanation: 'c' }],
    ['whitespace original', { original: '   ', corrected: 'b', tier: 'grammar', explanation: 'c' }],
    ['missing corrected', { original: 'a', tier: 'grammar', explanation: 'c' }],
    ['non-string corrected', { original: 'a', corrected: 42, tier: 'grammar', explanation: 'c' }],
    ['whitespace corrected', { original: 'a', corrected: '  ', tier: 'grammar', explanation: 'c' }],
    ['missing explanation', { original: 'a', corrected: 'b', tier: 'grammar' }],
    ['non-string explanation', { original: 'a', corrected: 'b', tier: 'grammar', explanation: 42 }],
    ['whitespace explanation', { original: 'a', corrected: 'b', tier: 'grammar', explanation: ' ' }],
    ['missing tier', { original: 'a', corrected: 'b', explanation: 'c' }],
    ['unknown tier', { original: 'a', corrected: 'b', tier: 'syntax', explanation: 'c' }],
  ])('rejects a correction with %s', (_label, badCorrection) => {
    expect(isWrittenStudioResponse(withCorrections([badCorrection]))).toBe(false)
  })

  it.each(['grammar', 'naturalness', 'domain_precision'])('accepts the %s tier', (tier) => {
    expect(isWrittenStudioResponse(withCorrections([correction({ tier })]))).toBe(true)
  })
})

describe('isWrittenStudioResponse — memory updates matrix', () => {
  it.each([['missing', undefined], ['non-array', 'nope'], ['object', {}]])(
    'rejects %s new_errors',
    (_label, newErrors) => {
      expect(isWrittenStudioResponse(withUpdates({ ...updates(), new_errors: newErrors }))).toBe(
        false,
      )
    },
  )

  it.each([
    ['null element', null],
    ['string element', 'error'],
  ])('rejects a new error that is %s', (_label, element) => {
    expect(isWrittenStudioResponse(withUpdates({ ...updates(), new_errors: [element] }))).toBe(
      false,
    )
  })

  it.each([
    ['unknown category', { category: 'syntax', pattern: 'p', correction: 'c' }],
    ['missing category', { pattern: 'p', correction: 'c' }],
    ['missing pattern', { category: 'grammar', correction: 'c' }],
    ['empty pattern', { category: 'grammar', pattern: '  ', correction: 'c' }],
    ['missing correction', { category: 'grammar', pattern: 'p' }],
    ['empty correction', { category: 'grammar', pattern: 'p', correction: '' }],
  ])('rejects a new error with %s', (_label, badError) => {
    expect(isWrittenStudioResponse(withUpdates({ ...updates(), new_errors: [badError] }))).toBe(
      false,
    )
  })

  it.each([['missing', undefined], ['non-array', 'nope'], ['object', {}]])(
    'rejects %s suggested_collocations',
    (_label, collocations) => {
      expect(
        isWrittenStudioResponse(withUpdates({ ...updates(), suggested_collocations: collocations })),
      ).toBe(false)
    },
  )

  it.each([
    ['null element', null],
    ['string element', 'collocation'],
  ])('rejects a suggested collocation that is %s', (_label, element) => {
    expect(
      isWrittenStudioResponse(withUpdates({ ...updates(), suggested_collocations: [element] })),
    ).toBe(false)
  })

  it.each([
    ['missing expression', { meaning: 'm' }],
    ['empty expression', { expression: '  ', meaning: 'm' }],
    ['missing meaning', { expression: 'e' }],
    ['whitespace meaning', { expression: 'e', meaning: '   ' }],
  ])('rejects a suggested collocation with %s', (_label, badCollocation) => {
    expect(
      isWrittenStudioResponse(
        withUpdates({ ...updates(), suggested_collocations: [badCollocation] }),
      ),
    ).toBe(false)
  })
})

describe('isWrittenStudioResponse — forward compatibility', () => {
  it('ignores unknown extra keys at every level', () => {
    const value = {
      ...validResponse(),
      extra_top: true,
      corrections: [{ ...correction(), extra_correction: 1 }],
      memory_updates: {
        ...updates(),
        extra_updates: 'ok',
        new_errors: [{ category: 'grammar', pattern: 'p', correction: 'c', extra_error: [] }],
        suggested_collocations: [
          { expression: 'e', meaning: 'm', extra_collocation: null },
        ],
      },
    }
    expect(isWrittenStudioResponse(value)).toBe(true)
  })

  it('accepts empty corrections and empty update arrays', () => {
    expect(
      isWrittenStudioResponse({
        reply: 'Hallo',
        corrections: [],
        memory_updates: { new_errors: [], suggested_collocations: [] },
      }),
    ).toBe(true)
  })
})
