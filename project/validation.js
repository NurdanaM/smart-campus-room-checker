export const OPEN_MINUTES = 480 // 08:00
export const CLOSE_MINUTES = 1200 // 20:00

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

export const BOOKING_INPUT_MESSAGES = {
  missingFields: 'Error: please fill in all fields.',
  badFormat: 'Error: time must be in HH:MM format.',
  endNotAfterStart: 'Error: end time must be after start time.',
  outsideOpeningHours: 'Error: bookings are allowed only between 08:00 and 20:00.',
}

export function trimValue(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function isValidTimeFormat(timeStr) {
  return TIME_PATTERN.test(timeStr)
}

export function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number)
  return hours * 60 + minutes
}

// Order matters: missing fields, then format, then ordering, then opening hours.
export function validateBookingInput(input) {
  const room = trimValue(input.room)
  const start = trimValue(input.start)
  const end = trimValue(input.end)

  if (!room || !start || !end) {
    return { ok: false, message: BOOKING_INPUT_MESSAGES.missingFields }
  }

  if (!isValidTimeFormat(start) || !isValidTimeFormat(end)) {
    return { ok: false, message: BOOKING_INPUT_MESSAGES.badFormat }
  }

  const startMinutes = parseTime(start)
  const endMinutes = parseTime(end)

  if (endMinutes <= startMinutes) {
    return { ok: false, message: BOOKING_INPUT_MESSAGES.endNotAfterStart }
  }

  if (startMinutes < OPEN_MINUTES || endMinutes > CLOSE_MINUTES) {
    return { ok: false, message: BOOKING_INPUT_MESSAGES.outsideOpeningHours }
  }

  return { ok: true, value: { room, start, end, startMinutes, endMinutes } }
}
