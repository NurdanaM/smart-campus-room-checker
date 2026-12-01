import { describe, expect, it } from 'vitest'
import { checkAvailability, matchesRequirements, minutesToTime } from '../availability.js'

const NOW = 540
const BOOKED = Object.freeze([Object.freeze([600, 660])])

function request(overrides = {}) {
  return {
    start: 720,
    end: 780,
    now: NOW,
    blocked: false,
    bookings: BOOKED,
    ...overrides,
  }
}

describe('checkAvailability', () => {
  it('AC1: rejects a start time equal to the current time as past', () => {
    expect(checkAvailability(request({ start: 540, end: 600 }))).toEqual({
      available: false,
      message: 'Unavailable — Start time must be after the current time (09:00).',
      type: 'error',
    })
  })

  it('AC1: rejects a start time before the current time', () => {
    expect(checkAvailability(request({ start: 480, end: 510 })).message).toBe(
      'Unavailable — Start time must be after the current time (09:00).'
    )
  })

  it('AC1: rejects a reversed interval', () => {
    expect(checkAvailability(request({ start: 780, end: 720 })).message).toBe(
      'Unavailable — Start time must be before end time.'
    )
  })

  it('AC1: rejects an equal start and end', () => {
    expect(checkAvailability(request({ start: 720, end: 720 })).message).toBe(
      'Unavailable — Start time must be before end time.'
    )
  })

  it('AC1: rejects an end time after 24:00', () => {
    expect(checkAvailability(request({ start: 1380, end: 1441 })).message).toBe(
      'Unavailable — End time must be no later than 24:00.'
    )
  })

  it('AC1: allows an end time of exactly 24:00 (1440)', () => {
    expect(checkAvailability(request({ start: 1320, end: 1440 }))).toEqual({
      available: true,
      message: 'Available',
      type: 'available',
    })
  })

  it('AC2: rejects a 121-minute duration', () => {
    expect(checkAvailability(request({ start: 720, end: 841 }))).toEqual({
      available: false,
      message: 'Unavailable — Booking is too long. The maximum duration is 120 minutes (2 hours). Please choose an earlier end time.',
      type: 'error',
    })
  })

  it('AC2: accepts a 120-minute duration', () => {
    expect(checkAvailability(request({ start: 720, end: 840 }))).toEqual({
      available: true,
      message: 'Available',
      type: 'available',
    })
  })

  it('AC3: reports a blocked room as unavailable', () => {
    expect(checkAvailability(request({ blocked: true }))).toEqual({
      available: false,
      message: 'Unavailable — Room 301 is currently blocked.',
      type: 'unavailable',
    })
  })

  it('AC3: blocked room message uses the roomName when provided', () => {
    expect(checkAvailability(request({ blocked: true, roomName: 'Main Hall 100' }))).toEqual({
      available: false,
      message: 'Unavailable — Main Hall 100 is currently blocked.',
      type: 'unavailable',
    })
  })

  it('AC4: rejects a slot that overlaps an existing booking', () => {
    expect(checkAvailability(request({ start: 630, end: 690 }))).toEqual({
      available: false,
      message:
        'Unavailable — The requested time overlaps with an existing booking.',
      type: 'unavailable',
    })
  })

  it('AC4: accepts a slot that ends exactly when a booking starts', () => {
    expect(checkAvailability(request({ start: 570, end: 600 })).available).toBe(true)
  })

  it('AC4: accepts a slot that starts exactly when a booking ends', () => {
    expect(checkAvailability(request({ start: 660, end: 720 })).available).toBe(true)
  })

  it('AC5: does not mutate a frozen bookings array', () => {
    const bookings = Object.freeze([Object.freeze([600, 660])])
    expect(() => checkAvailability(request({ start: 630, end: 690, bookings }))).not.toThrow()
    expect(() => checkAvailability(request({ start: 720, end: 780, bookings }))).not.toThrow()
    expect(bookings).toEqual([[600, 660]])
    expect(bookings[0]).toEqual([600, 660])
  })

  it('AC5: every result message is "Available" or starts with "Unavailable"', () => {
    const bookings = Object.freeze([Object.freeze([600, 660])])
    const cases = [
      request({ start: 540, end: 600 }),
      request({ start: 480, end: 510 }),
      request({ start: 780, end: 720 }),
      request({ start: 720, end: 720 }),
      request({ start: 1380, end: 1441 }),
      request({ start: 1320, end: 1440 }),
      request({ start: 720, end: 841 }),
      request({ start: 720, end: 840 }),
      request({ blocked: true, bookings }),
      request({ start: 630, end: 690, bookings }),
      request({ start: 570, end: 600, bookings }),
      request({ start: 660, end: 720, bookings }),
      request({ start: 720, end: 780, bookings }),
    ]
    for (const c of cases) {
      const { message } = checkAvailability(c)
      expect(
        message === 'Available' || message.startsWith('Unavailable'),
        `unexpected message: "${message}"`
      ).toBe(true)
    }
    expect(bookings).toEqual([[600, 660]])
  })
})

describe('matchesRequirements', () => {
  const room = {
    id: 'R301',
    name: 'Room 301',
    capacity: 30,
    equipment: ['projector', 'whiteboard'],
    blocked: false,
    bookings: [[600, 660]],
  }

  it('F1: capacity >= attendees is required', () => {
    expect(matchesRequirements(room, { attendees: 30, equipment: [] })).toBe(true)
    expect(matchesRequirements(room, { attendees: 31, equipment: [] })).toBe(false)
  })

  it('F2: room must have ALL selected equipment', () => {
    expect(matchesRequirements(room, { attendees: 1, equipment: ['projector'] })).toBe(true)
    expect(matchesRequirements(room, { attendees: 1, equipment: ['whiteboard'] })).toBe(true)
    expect(matchesRequirements(room, { attendees: 1, equipment: ['projector', 'whiteboard'] })).toBe(true)
    expect(matchesRequirements(room, { attendees: 1, equipment: ['computers'] })).toBe(false)
    expect(matchesRequirements(room, { attendees: 1, equipment: ['projector', 'microphone'] })).toBe(false)
  })

  it('F3: blocked status does not affect matching', () => {
    const blockedRoom = { ...room, blocked: true }
    expect(matchesRequirements(blockedRoom, { attendees: 1, equipment: [] })).toBe(true)
  })

  it('no requirements means all rooms match', () => {
    expect(matchesRequirements(room, { attendees: 0, equipment: [] })).toBe(true)
    expect(matchesRequirements(room, {})).toBe(true)
  })
})

describe('minutesToTime', () => {
  it('formats minutes as HH:MM', () => {
    expect(minutesToTime(540)).toBe('09:00')
    expect(minutesToTime(0)).toBe('00:00')
  })
})
