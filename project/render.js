import { minutesToTime } from './availability.js'
import { MESSAGES } from './rooms.js'

export function renderResult(resultEl, message, type) {
  resultEl.textContent = message
  resultEl.className = 'result result-' + type
}

export function clearResult(resultEl) {
  resultEl.textContent = ''
  resultEl.className = 'result'
}

export function renderExplanation(boxEl, textEl, message, source) {
  boxEl.hidden = false
  boxEl.className = 'explanation-box explanation-' + (source === 'mock' ? 'mock' : 'fallback')
  // textContent only: model output and user text are untrusted, never HTML.
  textEl.textContent = message
}

export function clearExplanation(boxEl, textEl) {
  boxEl.hidden = true
  textEl.textContent = ''
}

export function setExplainBusy(boxEl, textEl) {
  boxEl.hidden = false
  boxEl.className = 'explanation-box explanation-busy'
  textEl.textContent = 'Generating explanation…'
}

export function renderBookingsList(bookingsListEl, room) {
  if (!room) {
    bookingsListEl.innerHTML = `<li>${MESSAGES.noRoomSelected}</li>`
    return
  }

  if (room.bookings.length === 0) {
    bookingsListEl.innerHTML = `<li>${MESSAGES.noBookings}</li>`
    return
  }

  bookingsListEl.innerHTML = ''
  for (const [start, end] of room.bookings) {
    const li = document.createElement('li')
    li.textContent = `${minutesToTime(start)} – ${minutesToTime(end)}`
    bookingsListEl.appendChild(li)
  }
}

export function renderRoomOptions(roomSelectEl, matchingRooms) {
  roomSelectEl.innerHTML = ''
  for (const room of matchingRooms) {
    const option = document.createElement('option')
    option.value = room.id
    option.textContent = room.blocked ? `${room.name} (blocked)` : room.name
    roomSelectEl.appendChild(option)
  }
  if (matchingRooms.length > 0) {
    roomSelectEl.value = matchingRooms[0].id
  }
}
