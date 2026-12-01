import { validateBookingInput } from './validation.js'
import { minutesToTime } from './availability.js'

export const MAX_BOOKING_MINUTES = 180

export const BOOKING_RESULT_MESSAGES = {
  tooLong: 'Error: a booking can be at most 3 hours.',
  conflict: (room) => `Conflict: Room ${room} is already booked at this time.`,
  success: (room, start, end) => `Booked: Room ${room}, ${start}-${end}`,
}

export function initialBookings() {
  return {
    '101': [],
    '202': [[840, 930]], // 14:00 – 15:30
    '301': [[600, 660]], // 10:00 – 11:00
  }
}

export function hasOverlap(bookings, start, end) {
  // Touching ends is allowed: [10:00,11:00) and [11:00,12:00) do not overlap.
  return bookings.some(([bookedStart, bookedEnd]) => start < bookedEnd && bookedStart < end)
}

export function createBooking(state, input) {
  const checked = validateBookingInput(input)
  if (!checked.ok) return { ok: false, message: checked.message }

  const { room, start, end, startMinutes, endMinutes } = checked.value

  if (!Object.hasOwn(state, room)) {
    return { ok: false, message: `Error: room ${room} does not exist.` }
  }

  const roomBookings = state[room]

  if (endMinutes - startMinutes > MAX_BOOKING_MINUTES) {
    return { ok: false, message: BOOKING_RESULT_MESSAGES.tooLong }
  }

  if (hasOverlap(roomBookings, startMinutes, endMinutes)) {
    return { ok: false, message: BOOKING_RESULT_MESSAGES.conflict(room) }
  }

  roomBookings.push([startMinutes, endMinutes])
  const startLabel = minutesToTime(startMinutes)
  const endLabel = minutesToTime(endMinutes)
  return { ok: true, message: BOOKING_RESULT_MESSAGES.success(room, startLabel, endLabel) }
}
