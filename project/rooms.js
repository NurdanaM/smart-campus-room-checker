export const NOW = 540 // 09:00 in minutes after midnight

export const rooms = [
  {
    id: 'R301',
    name: 'Room 301',
    capacity: 30,
    equipment: ['projector', 'whiteboard'],
    blocked: false,
    bookings: [[600, 660]], // 10:00 – 11:00
  },
  {
    id: 'R302',
    name: 'Room 302',
    capacity: 12,
    equipment: ['whiteboard'],
    blocked: false,
    bookings: [[780, 840]], // 13:00 – 14:00
  },
  {
    id: 'L210',
    name: 'Computer Lab 210',
    capacity: 24,
    equipment: ['computers', 'projector'],
    blocked: false,
    bookings: [],
  },
  {
    id: 'H100',
    name: 'Main Hall 100',
    capacity: 120,
    equipment: ['projector', 'microphone', 'whiteboard'],
    blocked: true,
    bookings: [[900, 960]], // 15:00 – 16:00
  },
]

export const MESSAGES = {
  available: 'Available',
  reversed: 'Start time must be before end time.',
  tooLate: 'End time must be no later than 24:00.',
  past: (nowLabel) => `Start time must be after the current time (${nowLabel}).`,
  tooLong: 'Booking is too long. The maximum duration is 120 minutes (2 hours). Please choose an earlier end time.',
  blocked: (name) => `${name} is currently blocked.`,
  overlap: 'The requested time overlaps with an existing booking.',
  noRoomSelected: 'No room selected',
  noBookings: 'No existing bookings',
  emptyFields: 'Please enter both a start time and an end time.',
  noMatch:
    'No rooms match your requirements. Try fewer attendees or less equipment.',
}
