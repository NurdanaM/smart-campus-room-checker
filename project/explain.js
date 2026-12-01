import { minutesToTime, MAX_DURATION } from './availability.js'
import { MESSAGES } from './rooms.js'

export const EXPLAIN_MAX_INPUT_CHARS = 200
export const EXPLAIN_MAX_SENTENCES = 2
export const EXPLAIN_TIMEOUT_MS = 3000

export const REASON_CODES = [
  'available',
  'reversed',
  'tooLate',
  'past',
  'tooLong',
  'blocked',
  'overlap',
  'noRoom',
]

// Deterministic reason codes derived from the authoritative checker result.
// The LLM never decides availability — it only receives these facts.
export function toReasonCode(result) {
  if (result.available) return 'available'
  if (result.message.includes(MESSAGES.reversed)) return 'reversed'
  if (result.message.includes(MESSAGES.tooLate)) return 'tooLate'
  if (result.message.includes('Start time must be after the current time')) return 'past'
  if (result.message.includes(MESSAGES.tooLong)) return 'tooLong'
  if (result.message.includes('is currently blocked.')) return 'blocked'
  if (result.message.includes(MESSAGES.overlap)) return 'overlap'
  return 'noRoom'
}

export class ExplainValidationError extends Error {}

class ExplainTimeoutError extends Error {}

export function validateExplainInput(input) {
  if (input == null || typeof input !== 'object') {
    throw new ExplainValidationError('Invalid request: expected an availability result object.')
  }

  const required = ['roomLabel', 'startTime', 'endTime', 'isAvailable', 'reasonCode']
  for (const field of required) {
    if (!(field in input) || input[field] === undefined || input[field] === null) {
      throw new ExplainValidationError(`Invalid request: missing "${field}".`)
    }
  }

  for (const field of ['roomLabel', 'startTime', 'endTime', 'reasonCode']) {
    const value = input[field]
    if (typeof value !== 'string' || value.trim() === '') {
      throw new ExplainValidationError(`Invalid request: "${field}" must be a non-empty string.`)
    }
    if (value.length > EXPLAIN_MAX_INPUT_CHARS) {
      throw new ExplainValidationError(
        `Invalid request: "${field}" exceeds the ${EXPLAIN_MAX_INPUT_CHARS}-character limit.`
      )
    }
  }

  if (typeof input.isAvailable !== 'boolean') {
    throw new ExplainValidationError('Invalid request: "isAvailable" must be a boolean.')
  }

  if (!REASON_CODES.includes(input.reasonCode)) {
    throw new ExplainValidationError(`Invalid request: unknown reason code "${input.reasonCode}".`)
  }

  return {
    roomLabel: input.roomLabel.trim(),
    startTime: input.startTime.trim(),
    endTime: input.endTime.trim(),
    isAvailable: input.isAvailable,
    reasonCode: input.reasonCode,
  }
}

// MOCK adapter by default (mode: 'mock'): it does not call any network API and
// builds the explanation deterministically from the structured checker data.
// mode: 'real' keeps the same contract but requires an apiKey; without one it
// returns the deterministic fallback. A real adapter supplies its generator via
// the `generate` option, subject to the same timeout and fallback behavior.
export async function explainAvailability(input, options = {}) {
  const {
    apiKey = null,
    timeoutMs = EXPLAIN_TIMEOUT_MS,
    mode = 'mock',
    generate = buildMockModelOutput,
  } = options

  const safe = validateExplainInput(input)

  if (mode === 'real' && !apiKey) {
    return { explanation: fallbackExplanation(safe), source: 'fallback', reason: 'no-api-key' }
  }

  let timer
  try {
    // Mock "model call": instant, deterministic, no network.
    const raw = await Promise.race([
      Promise.resolve(generate(safe)),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new ExplainTimeoutError('timeout')), timeoutMs)
      }),
    ])
    const explanation = sanitizeExplanation(raw)
    return { explanation, source: 'mock', reason: 'ok' }
  } catch (err) {
    const reason = err instanceof ExplainTimeoutError ? 'timeout' : 'adapter-failed'
    return { explanation: fallbackExplanation(safe), source: 'fallback', reason }
  } finally {
    clearTimeout(timer)
  }
}

function clampSentenceCount(text, maxSentences) {
  const parts = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.slice(0, maxSentences).join(' ')
}

export function sanitizeExplanation(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new ExplainValidationError('Empty model output.')
  }

  // Strip any markup/HTML so untrusted model output can never inject content.
  const stripped = raw.replace(/<[^>]*>/g, '').replace(/[*_`#]/g, '').trim()

  if (stripped.length > EXPLAIN_MAX_INPUT_CHARS) {
    throw new ExplainValidationError('Model output exceeds the length limit.')
  }

  const limited = clampSentenceCount(stripped, EXPLAIN_MAX_SENTENCES)
  if (!limited) throw new ExplainValidationError('Model output is empty.')
  return limited
}

export function fallbackExplanation({ roomLabel, startTime, endTime, isAvailable, reasonCode }) {
  const from = minutesToTime(timeStrToMinutes(startTime))
  const to = minutesToTime(timeStrToMinutes(endTime))
  const slot = `${from}–${to}`

  if (isAvailable) {
    return `${roomLabel} is available for ${slot}. The deterministic checker found no conflicts.`
  }

  const reasons = {
    reversed: `The start time is not before the end time, so ${slot} cannot be checked.`,
    tooLate: `The slot ${slot} ends after 24:00, which is not allowed.`,
    past: `The slot ${slot} starts at or before the current time (09:00).`,
    tooLong: `The slot ${slot} is longer than ${MAX_DURATION} minutes.`,
    blocked: `${roomLabel} is blocked, so ${slot} is unavailable.`,
    overlap: `The slot ${slot} overlaps an existing booking in ${roomLabel}.`,
    noRoom: `No room is selected, so ${slot} cannot be checked.`,
  }
  return reasons[reasonCode] || `The slot ${slot} in ${roomLabel} is unavailable.`
}

function timeStrToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number)
  return h * 60 + m
}

function buildMockModelOutput({ roomLabel, startTime, endTime, isAvailable, reasonCode }) {
  const from = minutesToTime(timeStrToMinutes(startTime))
  const to = minutesToTime(timeStrToMinutes(endTime))
  const slot = `${from}–${to}`

  if (isAvailable) {
    return `${roomLabel} looks free for ${slot}. No rule in the checker blocks this slot.`
  }

  const reasons = {
    reversed: `The times for ${slot} run backwards. Swap start and end so the start comes first.`,
    tooLate: `The slot ${slot} ends past midnight. Keep the end time at 24:00 or earlier.`,
    past: `The slot ${slot} starts at or before 09:00. Pick a time after the current time.`,
    tooLong: `The slot ${slot} exceeds ${MAX_DURATION} minutes. Shorten the meeting to fit.`,
    blocked: `${roomLabel} is blocked during ${slot}. Choose another room or time.`,
    overlap: `The slot ${slot} collides with an existing booking in ${roomLabel}. Try an adjacent free time.`,
    noRoom: `No room is selected for ${slot}. Choose a room to get an explanation.`,
  }
  return reasons[reasonCode] || `${roomLabel} is unavailable for ${slot}. Check the booking status above.`
}
