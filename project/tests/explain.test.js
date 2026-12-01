import { describe, expect, it } from 'vitest'
import {
  explainAvailability,
  sanitizeExplanation,
  toReasonCode,
  fallbackExplanation,
  ExplainValidationError,
  EXPLAIN_MAX_INPUT_CHARS,
  EXPLAIN_MAX_SENTENCES,
} from '../explain.js'

const BASE = {
  roomLabel: 'Room 301',
  startTime: '10:00',
  endTime: '11:00',
  isAvailable: false,
  reasonCode: 'overlap',
}

describe('input validation', () => {
  it('rejects a missing required field', async () => {
    const { reasonCode, ...missingReason } = BASE
    await expect(explainAvailability(missingReason)).rejects.toThrow(ExplainValidationError)
  })

  it('rejects an empty roomLabel', async () => {
    await expect(explainAvailability({ ...BASE, roomLabel: '   ' })).rejects.toThrow(
      ExplainValidationError
    )
  })

  it('rejects a non-boolean isAvailable', async () => {
    await expect(explainAvailability({ ...BASE, isAvailable: 'yes' })).rejects.toThrow(
      ExplainValidationError
    )
  })

  it('rejects an unknown reason code', async () => {
    await expect(explainAvailability({ ...BASE, reasonCode: 'made_up' })).rejects.toThrow(
      ExplainValidationError
    )
  })

  it(`rejects input longer than ${EXPLAIN_MAX_INPUT_CHARS} characters`, async () => {
    await expect(
      explainAvailability({ ...BASE, roomLabel: 'R'.repeat(EXPLAIN_MAX_INPUT_CHARS + 1) })
    ).rejects.toThrow(ExplainValidationError)
  })

  it('accepts a well-formed input and trims strings', async () => {
    const outcome = await explainAvailability({ ...BASE, roomLabel: '  Room 301  ' })
    expect(outcome.explanation).toContain('Room 301')
    expect(outcome.explanation.length).toBeGreaterThan(0)
  })
})

describe('output contract', () => {
  it('returns at most two sentences', async () => {
    const outcome = await explainAvailability(BASE)
    const sentences = outcome.explanation.split(/[.!?]\s*/).filter(Boolean)
    expect(sentences.length).toBeLessThanOrEqual(EXPLAIN_MAX_SENTENCES)
  })

  it('never returns an empty explanation', async () => {
    for (const reasonCode of ['available', 'overlap', 'blocked', 'past', 'tooLong']) {
      const outcome = await explainAvailability({ ...BASE, reasonCode })
      expect(outcome.explanation.trim().length).toBeGreaterThan(0)
    }
  })
})

describe('sanitizeExplanation (untrusted model output)', () => {
  it('strips HTML markup so output cannot inject content', () => {
    expect(sanitizeExplanation('<script>alert(1)</script>Room is busy.')).toBe(
      'alert(1)Room is busy.'
    )
  })

  it('rejects empty output', () => {
    expect(() => sanitizeExplanation('   ')).toThrow(ExplainValidationError)
  })

  it('rejects overly long output', () => {
    expect(() => sanitizeExplanation('x'.repeat(EXPLAIN_MAX_INPUT_CHARS + 1))).toThrow(
      ExplainValidationError
    )
  })

  it('clamps to the maximum sentence count', () => {
    const out = sanitizeExplanation('One. Two. Three. Four.')
    expect(out).toBe('One. Two.')
  })
})

describe('toReasonCode (from authoritative checker result)', () => {
  it('maps checker results to reason codes', () => {
    expect(toReasonCode({ available: true, message: 'Available' })).toBe('available')
    expect(
      toReasonCode({
        available: false,
        message: 'Unavailable — The requested time overlaps with an existing booking.',
      })
    ).toBe('overlap')
    expect(
      toReasonCode({ available: false, message: 'Unavailable — Room 301 is currently blocked.' })
    ).toBe('blocked')
  })
})

describe('fallback explanation (no API key / adapter failure)', () => {
  it('is used when no API key is configured', async () => {
    const outcome = await explainAvailability(BASE, { apiKey: null, mode: 'real' })
    expect(outcome.source).toBe('fallback')
    expect(outcome.reason).toBe('no-api-key')
    expect(outcome.explanation).toContain('Room 301')
  })

  it('reflects isAvailable and reasonCode deterministically', () => {
    const fallback = fallbackExplanation({ ...BASE, isAvailable: true, reasonCode: 'available' })
    expect(fallback).toContain('available')
  })
})

describe('mock mode and timeout handling', () => {
  it('(a) default mode returns source mock without an API key', async () => {
    const outcome = await explainAvailability(BASE)
    expect(outcome.source).toBe('mock')
    expect(outcome.reason).toBe('ok')
    expect(typeof outcome.explanation).toBe('string')
    expect(outcome.explanation.length).toBeGreaterThan(0)
  })

  it('(b) a slow generate triggers the fallback with reason timeout', async () => {
    const slowGenerate = () => new Promise((resolve) => setTimeout(() => resolve('Too late.'), 50))
    const outcome = await explainAvailability(BASE, {
      timeoutMs: 10,
      generate: slowGenerate,
    })
    expect(outcome.source).toBe('fallback')
    expect(outcome.reason).toBe('timeout')
    expect(outcome.explanation).toContain('Room 301')
  })

  it('(c) a throwing generate returns the fallback', async () => {
    const outcome = await explainAvailability(BASE, {
      generate: () => {
        throw new Error('boom')
      },
    })
    expect(outcome.source).toBe('fallback')
    expect(outcome.reason).toBe('adapter-failed')
    expect(outcome.explanation).toContain('Room 301')
  })
})
