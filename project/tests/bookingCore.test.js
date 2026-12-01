import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createBooking, hasOverlap, initialBookings, MAX_BOOKING_MINUTES } from '../booking.js'

const OK = { room: '101', start: '12:00', end: '13:00' }

describe('initialBookings', () => {
  it('seeds Room 301 10:00-11:00 and Room 202 14:00-15:30 in memory', () => {
    const state = initialBookings()
    expect(state['301']).toEqual([[600, 660]])
    expect(state['202']).toEqual([[840, 930]])
    expect(state['101']).toEqual([])
  })

  it('returns a fresh copy each call so tests do not share state', () => {
    const a = initialBookings()
    const b = initialBookings()
    expect(a).not.toBe(b)
    expect(a['301']).not.toBe(b['301'])
  })
})

describe('hasOverlap', () => {
  const bookings = [[600, 660]] // 10:00-11:00

  it('detects partial and full overlaps', () => {
    expect(hasOverlap(bookings, 630, 690)).toBe(true)
    expect(hasOverlap(bookings, 570, 690)).toBe(true)
    expect(hasOverlap(bookings, 601, 602)).toBe(true)
  })

  it('allows touching ends', () => {
    expect(hasOverlap(bookings, 570, 600)).toBe(false)
    expect(hasOverlap(bookings, 660, 720)).toBe(false)
  })
})

describe('createBooking (exact message order)', () => {
  it('1-4. returns the validation message for bad input', () => {
    expect(createBooking(initialBookings(), { ...OK, room: '' }).message).toBe(
      'Error: please fill in all fields.'
    )
    expect(createBooking(initialBookings(), { ...OK, start: '9:00' }).message).toBe(
      'Error: time must be in HH:MM format.'
    )
    expect(createBooking(initialBookings(), { ...OK, start: '13:00' }).message).toBe(
      'Error: end time must be after start time.'
    )
    expect(createBooking(initialBookings(), { ...OK, start: '06:00' }).message).toBe(
      'Error: bookings are allowed only between 08:00 and 20:00.'
    )
  })

  it('5. rejects a booking longer than 3 hours with the exact message', () => {
    const state = initialBookings()
    const outcome = createBooking(state, { room: '101', start: '12:00', end: '15:01' })
    expect(outcome.ok).toBe(false)
    expect(outcome.message).toBe('Error: a booking can be at most 3 hours.')
    expect(MAX_BOOKING_MINUTES).toBe(180)
  })

  it('5. accepts a booking of exactly 3 hours', () => {
    const state = initialBookings()
    const outcome = createBooking(state, { room: '101', start: '12:00', end: '15:00' })
    expect(outcome.ok).toBe(true)
  })

  it('6. rejects an overlap with the exact room-specific message', () => {
    const state = initialBookings()
    const outcome = createBooking(state, { room: '301', start: '10:30', end: '11:30' })
    expect(outcome.ok).toBe(false)
    expect(outcome.message).toBe('Conflict: Room 301 is already booked at this time.')
  })

  it('6. allows bookings touching the ends of an existing booking', () => {
    const state = initialBookings()
    expect(createBooking(state, { room: '301', start: '09:00', end: '10:00' }).ok).toBe(true)
    const fresh = initialBookings()
    expect(createBooking(fresh, { room: '301', start: '11:00', end: '12:00' }).ok).toBe(true)
  })

  it('6. checks the selected room only', () => {
    const state = initialBookings()
    // 14:00-15:00 overlaps Room 202 but not Room 101
    expect(createBooking(state, { room: '202', start: '14:00', end: '15:00' }).ok).toBe(false)
    expect(createBooking(state, { room: '101', start: '14:00', end: '15:00' }).ok).toBe(true)
  })

  it('adds a valid booking to the room state and returns the success message', () => {
    const state = initialBookings()
    const outcome = createBooking(state, OK)
    expect(outcome.ok).toBe(true)
    expect(outcome.message).toBe('Booked: Room 101, 12:00-13:00')
    expect(state['101']).toEqual([[720, 780]])
  })

  it('rejects a room that does not exist in state and stores nothing', () => {
    const state = initialBookings()
    const outcome = createBooking(state, { room: '999', start: '12:00', end: '13:00' })
    expect(outcome.ok).toBe(false)
    expect(outcome.message).toBe('Error: room 999 does not exist.')
    expect(Object.values(state).flat()).toEqual(initialBookings() && [
      [840, 930],
      [600, 660],
    ])
  })
})

describe('booking form placeholder option', () => {
  it('the placeholder option has an empty value attribute', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    expect(html).toContain('<option value="">Select room</option>')
  })
})
