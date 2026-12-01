import { describe, expect, it } from 'vitest'
import { checkAvailability, timeToMinutes } from '../availability.js'

// Fictional data: current time 09:00, Room 301 booked 10:00–11:00
const NOW = timeToMinutes('09:00')
const BOOKINGS = [[timeToMinutes('10:00'), timeToMinutes('11:00')]]

function check(start, end) {
  return checkAvailability({
    start: timeToMinutes(start),
    end: timeToMinutes(end),
    now: NOW,
    blocked: false,
    bookings: BOOKINGS,
    roomName: 'Room 301',
  })
}

describe('Issue #2: duration limit regression tests (0 / 120 / 121 minutes)', () => {
  it('rejects a 0-minute request (12:00–12:00)', () => {
    const result = check('12:00', '12:00')
    expect(result.available).toBe(false)
    expect(result.message).toBe('Unavailable — Start time must be before end time.')
  })

  it('accepts exactly 120 minutes (12:00–14:00)', () => {
    const result = check('12:00', '14:00')
    expect(result.available).toBe(true)
    expect(result.message).toBe('Available')
  })

  it('rejects 121 minutes (12:00–14:01) with the clear limit message', () => {
    const result = check('12:00', '14:01')
    expect(result.available).toBe(false)
    expect(result.type).toBe('error')
    expect(result.message).toBe(
      'Unavailable — Booking is too long. The maximum duration is 120 minutes (2 hours). Please choose an earlier end time.'
    )
  })

  it('does not change existing bookings (AC5)', () => {
    const before = JSON.stringify(BOOKINGS)
    check('12:00', '14:01')
    check('12:00', '14:00')
    expect(JSON.stringify(BOOKINGS)).toBe(before)
  })
})
