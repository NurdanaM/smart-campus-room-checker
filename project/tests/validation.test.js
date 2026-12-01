import { describe, expect, it } from 'vitest'
import {
  validateBookingInput,
  isValidTimeFormat,
  trimValue,
  BOOKING_INPUT_MESSAGES,
} from '../validation.js'

describe('isValidTimeFormat', () => {
  it('accepts valid HH:MM strings', () => {
    expect(isValidTimeFormat('00:00')).toBe(true)
    expect(isValidTimeFormat('08:00')).toBe(true)
    expect(isValidTimeFormat('23:59')).toBe(true)
  })

  it('rejects invalid hours, minutes, and shapes', () => {
    expect(isValidTimeFormat('24:00')).toBe(false)
    expect(isValidTimeFormat('08:60')).toBe(false)
    expect(isValidTimeFormat('8:00')).toBe(false)
    expect(isValidTimeFormat('0800')).toBe(false)
    expect(isValidTimeFormat('08:00 ')).toBe(false)
    expect(isValidTimeFormat('')).toBe(false)
  })
})

describe('trimValue', () => {
  it('trims surrounding spaces', () => {
    expect(trimValue('  10:00  ')).toBe('10:00')
  })

  it('returns an empty string for non-strings', () => {
    expect(trimValue(undefined)).toBe('')
    expect(trimValue(null)).toBe('')
    expect(trimValue(5)).toBe('')
  })
})

describe('validateBookingInput (exact check order)', () => {
  const OK = { room: '301', start: '12:00', end: '13:00' }

  it('1. missing room, "Select room", or empty times', () => {
    const msg = BOOKING_INPUT_MESSAGES.missingFields
    expect(validateBookingInput({ ...OK, room: '' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, room: '   ' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, start: '' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, end: '' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, start: '   ' }).message).toBe(msg)
  })

  it('2. non-HH:MM times are rejected after the empty check', () => {
    const msg = BOOKING_INPUT_MESSAGES.badFormat
    expect(validateBookingInput({ ...OK, start: '7:30' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, end: '25:00' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, start: 'abc' }).message).toBe(msg)
  })

  it('3. end <= start is rejected after the format check', () => {
    const msg = BOOKING_INPUT_MESSAGES.endNotAfterStart
    expect(validateBookingInput({ ...OK, end: '12:00' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, start: '13:00', end: '12:00' }).message).toBe(msg)
  })

  it('4. times outside 08:00-20:00 are rejected after ordering', () => {
    const msg = BOOKING_INPUT_MESSAGES.outsideOpeningHours
    expect(validateBookingInput({ ...OK, start: '07:59' }).message).toBe(msg)
    expect(validateBookingInput({ ...OK, end: '20:01' }).message).toBe(msg)
  })

  it('4. boundary times 08:00 and 20:00 are accepted', () => {
    const result = validateBookingInput({ room: '101', start: '08:00', end: '20:00' })
    expect(result.ok).toBe(true)
  })

  it('trims spaces before validating', () => {
    const result = validateBookingInput({ room: ' 301 ', start: ' 12:00 ', end: ' 13:00 ' })
    expect(result.ok).toBe(true)
    expect(result.value.room).toBe('301')
  })

  it('returns parsed minutes on success', () => {
    const result = validateBookingInput(OK)
    expect(result.ok).toBe(true)
    expect(result.value.startMinutes).toBe(720)
    expect(result.value.endMinutes).toBe(780)
  })
})
