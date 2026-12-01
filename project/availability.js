import { MESSAGES } from './rooms.js'
import { matchesRequirements } from './filtering.js'

export { matchesRequirements }

export const MAX_DURATION = 120
export const DAY_END = 1440

export function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number)
  return hours * 60 + minutes
}

export function normalizeEnd(end, start) {
  // 00:00 in the end field means midnight at the end of the day (24:00 = 1440).
  if (end === 0 && start > 0) return DAY_END
  return end
}

function unavailable(message, type) {
  return { available: false, message: 'Unavailable — ' + message, type }
}

export function checkAvailability({ start, end, now, blocked, bookings, roomName }) {
  if (start >= end) {
    return unavailable(MESSAGES.reversed, 'error')
  }

  if (end > DAY_END) {
    return unavailable(MESSAGES.tooLate, 'error')
  }

  if (start <= now) {
    return unavailable(MESSAGES.past(minutesToTime(now)), 'error')
  }

  if (end - start > MAX_DURATION) {
    return unavailable(MESSAGES.tooLong, 'error')
  }

  if (blocked) {
    const name = roomName || 'Room 301'
    return unavailable(MESSAGES.blocked(name), 'unavailable')
  }

  const overlaps = bookings.some(([bs, be]) => start < be && bs < end)
  if (overlaps) {
    return unavailable(MESSAGES.overlap, 'unavailable')
  }

  return { available: true, message: MESSAGES.available, type: 'available' }
}
