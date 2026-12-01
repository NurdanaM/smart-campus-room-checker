import './style.css'
import { NOW, rooms, MESSAGES } from './rooms.js'
import {
  checkAvailability,
  timeToMinutes,
  normalizeEnd,
} from './availability.js'
import { matchesRequirements } from './filtering.js'
import {
  explainAvailability,
  toReasonCode,
  ExplainValidationError,
} from './explain.js'
import {
  renderResult,
  clearResult,
  renderBookingsList,
  renderRoomOptions,
  renderExplanation,
  clearExplanation,
  setExplainBusy,
} from './render.js'

import { initBookingUI } from './ui.js'

const roomSelect = document.getElementById('room-select')
const attendeesInput = document.getElementById('attendees')
const equipmentCheckboxes = document.querySelectorAll('input[name="equipment"]')
const startInput = document.getElementById('start-time')
const endInput = document.getElementById('end-time')
const checkBtn = document.getElementById('check-btn')
const resultDiv = document.getElementById('result')
const explainBtn = document.getElementById('explain-btn')
const explainBox = document.getElementById('explanation-box')
const explainText = document.getElementById('explanation-text')
const bookingsList = document.getElementById('bookings-list')
const roomInfoHeading = document.getElementById('room-info-name')

function getSelectedEquipment() {
  return Array.from(equipmentCheckboxes)
    .filter((cb) => cb.checked)
    .map((cb) => cb.value)
}

function getMatchingRooms() {
  const attendees = Number(attendeesInput.value) || 0
  const equipment = getSelectedEquipment()
  return rooms.filter((room) =>
    matchesRequirements(room, { attendees, equipment })
  )
}

function getSelectedRoom() {
  return rooms.find((room) => room.id === roomSelect.value)
}

function updateRoomOptions() {
  const matching = getMatchingRooms()

  if (matching.length === 0) {
    renderResult(resultDiv, MESSAGES.noMatch, 'error')
    checkBtn.disabled = true
    explainBtn.disabled = true
    clearExplanation(explainBox, explainText)
    renderBookingsList(bookingsList, null)
    roomInfoHeading.textContent = '—'
    roomSelect.innerHTML = ''
    return
  }

  clearResult(resultDiv)
  explainBtn.disabled = true
  clearExplanation(explainBox, explainText)
  checkBtn.disabled = false
  renderRoomOptions(roomSelect, matching)
  renderBookingsList(bookingsList, getSelectedRoom())
  roomInfoHeading.textContent = getSelectedRoom().name
}

function onSelectedRoomChanged() {
  const room = getSelectedRoom()
  renderBookingsList(bookingsList, room)
  roomInfoHeading.textContent = room ? room.name : '—'

  const startStr = startInput.value
  const endStr = endInput.value
  if (startStr && endStr) {
    runCheck()
  } else {
    clearResult(resultDiv)
    explainBtn.disabled = true
    clearExplanation(explainBox, explainText)
  }
}

function runCheck() {
  const room = getSelectedRoom()
  if (!room) return

  const startStr = startInput.value
  const endStr = endInput.value

  if (!startStr || !endStr) {
    renderResult(resultDiv, MESSAGES.emptyFields, 'error')
    explainBtn.disabled = true
    clearExplanation(explainBox, explainText)
    return
  }

  const start = timeToMinutes(startStr)
  const end = normalizeEnd(timeToMinutes(endStr), start)

  const result = checkAvailability({
    start,
    end,
    now: NOW,
    blocked: room.blocked,
    bookings: room.bookings,
    roomName: room.name,
  })
  renderResult(resultDiv, result.message, result.type)
  clearExplanation(explainBox, explainText)
  lastCheckResult = { ...result, roomLabel: room.name, startTime: startStr, endTime: endStr }
  explainBtn.disabled = false
}

let lastCheckResult = null

function buildExplainInput() {
  if (!lastCheckResult) return null
  return {
    roomLabel: lastCheckResult.roomLabel,
    startTime: lastCheckResult.startTime,
    endTime: lastCheckResult.endTime,
    isAvailable: lastCheckResult.available,
    reasonCode: toReasonCode(lastCheckResult),
  }
}

async function onExplainClicked() {
  const input = buildExplainInput()
  if (!input) return

  explainBtn.disabled = true
  setExplainBusy(explainBox, explainText)

  let outcome
  try {
    outcome = await explainAvailability(input)
  } catch (err) {
    if (err instanceof ExplainValidationError) {
      renderExplanation(explainBox, explainText, err.message, 'fallback')
    } else {
      renderExplanation(
        explainBox,
        explainText,
        'The explanation service is unavailable. The availability result above remains authoritative.',
        'fallback'
      )
    }
    explainBtn.disabled = false
    return
  }

  renderExplanation(explainBox, explainText, outcome.explanation, outcome.source)
  explainBtn.disabled = false
}

attendeesInput.addEventListener('input', updateRoomOptions)
equipmentCheckboxes.forEach((cb) =>
  cb.addEventListener('change', updateRoomOptions)
)
roomSelect.addEventListener('change', onSelectedRoomChanged)
checkBtn.addEventListener('click', runCheck)
explainBtn.addEventListener('click', onExplainClicked)
explainBtn.disabled = true

updateRoomOptions()
initBookingUI()
