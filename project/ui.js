import { createBooking, initialBookings } from './booking.js'
import { minutesToTime } from './availability.js'

export const ROOM_IDS = ['101', '202', '301']

export function renderMessage(messageEl, text) {
  messageEl.textContent = text
}

export function renderBookingList(listEl, state) {
  listEl.innerHTML = ''
  for (const room of ROOM_IDS) {
    for (const [start, end] of state[room] || []) {
      const li = document.createElement('li')
      li.textContent = `Room ${room}: ${minutesToTime(start)}-${minutesToTime(end)}`
      listEl.appendChild(li)
    }
  }
}

export function initBookingUI() {
  const roomSelect = document.getElementById('book-room-select')
  const startInput = document.getElementById('book-start')
  const endInput = document.getElementById('book-end')
  const bookBtn = document.getElementById('book-btn')
  const messageEl = document.getElementById('book-message')
  const listEl = document.getElementById('bookings-overview')

  const state = initialBookings()
  renderBookingList(listEl, state)

  bookBtn.addEventListener('click', () => {
    const outcome = createBooking(state, {
      room: roomSelect.value,
      start: startInput.value,
      end: endInput.value,
    })
    renderMessage(messageEl, outcome.message)
    if (outcome.ok) {
      startInput.value = ''
      endInput.value = ''
      renderBookingList(listEl, state)
    }
  })
}
