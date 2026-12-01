import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const AVAILABLE = 'Available'
const OVERLAP = 'Unavailable — The requested time overlaps with an existing booking.'
const REVERSED = 'Unavailable — Start time must be before end time.'
const PAST = 'Unavailable — Start time must be after the current time (09:00).'
const TOO_LONG = 'Unavailable — Booking is too long. The maximum duration is 120 minutes (2 hours). Please choose an earlier end time.'
const EMPTY_FIELDS = 'Please enter both a start time and an end time.'
const NO_MATCH = 'No rooms match your requirements. Try fewer attendees or less equipment.'
const BLOCKED_H100 = 'Unavailable — Main Hall 100 is currently blocked.'

function createElement(tag) {
  const listeners = {}
  const children = []
  return {
    tagName: (tag || 'div').toUpperCase(),
    value: '',
    checked: false,
    disabled: false,
    textContent: '',
    className: '',
    _innerHTML: '',
    get innerHTML() {
      return this._innerHTML
    },
    set innerHTML(val) {
      this._innerHTML = val
      this.children.length = 0
    },
    childNodes: [],
    children,
    appendChild(child) {
      children.push(child)
      this._innerHTML += child.textContent || ''
    },
    addEventListener(type, handler) {
      listeners[type] = handler
    },
    click() {
      if (listeners.click) listeners.click()
    },
    input() {
      if (listeners.input) listeners.input()
    },
    change() {
      if (listeners.change) listeners.change()
    },
  }
}

async function loadApp() {
  vi.resetModules()
  const equipmentCbs = ['projector', 'whiteboard', 'computers', 'microphone'].map((value) => {
    const cb = createElement('input')
    cb.value = value
    return cb
  })
  const elements = {
    'room-select': createElement('select'),
    attendees: createElement('input'),
    'start-time': createElement('input'),
    'end-time': createElement('input'),
    'check-btn': createElement('button'),
    'explain-btn': createElement('button'),
    'explanation-box': createElement('div'),
    'explanation-text': createElement('p'),
    result: createElement('div'),
    'bookings-list': createElement('ul'),
    'room-info-name': createElement('h2'),
    'book-room-select': createElement('select'),
    'book-start': createElement('input'),
    'book-end': createElement('input'),
    'book-btn': createElement('button'),
    'book-message': createElement('p'),
    'bookings-overview': createElement('ul'),
  }
  const doc = {
    getElementById: (id) => elements[id],
    querySelectorAll: (sel) => {
      if (sel === 'input[name="equipment"]') return equipmentCbs
      return []
    },
    createElement: (tag) => createElement(tag),
  }
  vi.stubGlobal('document', doc)
  await import('../main.js')
  return { elements, equipmentCbs }
}

describe('room availability checker', () => {
  let elements, equipmentCbs

  beforeEach(async () => {
    const ctx = await loadApp()
    elements = ctx.elements
    equipmentCbs = ctx.equipmentCbs
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function check(start, end) {
    elements['start-time'].value = start
    elements['end-time'].value = end
    elements['check-btn'].click()
    return elements.result.textContent
  }

  function setAttendees(n) {
    elements.attendees.value = n
    elements.attendees.input()
  }

  function toggleEquipment(value, checked) {
    const cb = equipmentCbs.find((c) => c.value === value)
    cb.checked = checked
    cb.change()
  }

  function getRoomOptions() {
    return Array.from(elements['room-select'].children).map((opt) => ({
      value: opt.value,
      text: opt.textContent,
    }))
  }

  function selectRoom(id) {
    elements['room-select'].value = id
    elements['room-select'].change()
  }

  it('initially shows all 4 rooms (attendees 1, no equipment)', () => {
    const opts = getRoomOptions()
    expect(opts).toHaveLength(4)
    expect(opts.map((o) => o.value)).toEqual(['R301', 'R302', 'L210', 'H100'])
  })

  it('F1: filters rooms by capacity >= attendees', () => {
    setAttendees(25)
    const opts = getRoomOptions()
    expect(opts.map((o) => o.value)).toEqual(['R301', 'H100'])
  })

  it('F2: filters rooms that have ALL selected equipment', () => {
    toggleEquipment('projector', true)
    toggleEquipment('whiteboard', true)
    const opts = getRoomOptions()
    expect(opts.map((o) => o.value)).toEqual(['R301', 'H100'])
  })

  it('F2: selecting microphone narrows to only H100', () => {
    toggleEquipment('microphone', true)
    const opts = getRoomOptions()
    expect(opts.map((o) => o.value)).toEqual(['H100'])
  })

  it('F3: blocked rooms that match are still shown, labeled "(blocked)"', () => {
    toggleEquipment('microphone', true)
    const opts = getRoomOptions()
    expect(opts).toHaveLength(1)
    expect(opts[0].value).toBe('H100')
    expect(opts[0].text).toBe('Main Hall 100 (blocked)')
  })

  it('F3: blocked room is always Unavailable with the room name', () => {
    toggleEquipment('microphone', true)
    expect(check('12:00', '13:00')).toBe(BLOCKED_H100)
  })

  it('F4: no rooms match shows no-match message and disables check', () => {
    setAttendees(200)
    const opts = getRoomOptions()
    expect(opts).toHaveLength(0)
    expect(elements.result.textContent).toBe(NO_MATCH)
    expect(elements['check-btn'].disabled).toBe(true)
  })

  it('F5: changing room updates bookings list', () => {
    selectRoom('L210')
    expect(elements['bookings-list'].innerHTML).toContain('No existing bookings')
    selectRoom('R302')
    expect(elements['bookings-list'].innerHTML).toContain('13:00')
    expect(elements['bookings-list'].innerHTML).toContain('14:00')
  })

  it('F5: changing room with both times filled re-runs the check', () => {
    elements['start-time'].value = '12:00'
    elements['end-time'].value = '13:00'
    selectRoom('R301')
    expect(elements.result.textContent).toBe(AVAILABLE)
  })

  it('F5: changing room without times clears the result', () => {
    elements['start-time'].value = '12:00'
    elements['end-time'].value = '13:00'
    selectRoom('R301')
    expect(elements.result.textContent).toBe(AVAILABLE)
    elements['start-time'].value = ''
    elements['end-time'].value = ''
    selectRoom('R301')
    expect(elements.result.textContent).toBe('')
  })

  it('AC1: rejects a start time at or before the current time (09:00)', () => {
    expect(check('08:00', '08:30')).toBe(PAST)
    expect(check('09:00', '10:00')).toBe(PAST)
  })

  it('AC1: rejects a reversed interval where start is after end', () => {
    expect(check('12:00', '11:00')).toBe(REVERSED)
  })

  it('AC1: rejects an end time after 24:00 via midnight conversion (23:00 to 00:01)', () => {
    // 23:00 start = 1380; end 00:01 → 1 (no midnight bump since start > 0 means
    // end 0 → 1440, but 00:01 is 1, so start >= end fires first)
    expect(check('23:00', '00:01')).toBe(REVERSED)
  })

  it('AC2: rejects a duration longer than 120 minutes', () => {
    expect(check('12:00', '14:01')).toBe(TOO_LONG)
  })

  it('AC2: accepts a duration of exactly 120 minutes', () => {
    expect(check('12:00', '14:00')).toBe(AVAILABLE)
  })

  it('AC3: blocked room (R301 equivalent via old message) is unavailable', () => {
    setAttendees(25)
    toggleEquipment('projector', true)
    toggleEquipment('whiteboard', true)
    selectRoom('H100')
    expect(check('12:00', '13:00')).toBe(BLOCKED_H100)
    expect(elements.result.className).toBe('result result-unavailable')
  })

  it('AC4: rejects overlap with R301 booking (10:00-11:00)', () => {
    selectRoom('R301')
    expect(check('10:30', '11:30')).toBe(OVERLAP)
    expect(check('09:30', '10:30')).toBe(OVERLAP)
    expect(check('10:00', '11:00')).toBe(OVERLAP)
  })

  it('AC4: accepts slots touching only at endpoints for R301', () => {
    selectRoom('R301')
    expect(check('09:30', '10:00')).toBe(AVAILABLE)
    expect(check('11:00', '12:00')).toBe(AVAILABLE)
  })

  it('AC4: uses only the selected room bookings (R302 13:00-14:00)', () => {
    selectRoom('R302')
    expect(check('10:30', '11:30')).toBe(AVAILABLE)
    expect(check('13:30', '14:30')).toBe(OVERLAP)
  })

  it('AC4: L210 has no bookings so any valid slot is available', () => {
    selectRoom('L210')
    expect(check('12:00', '13:00')).toBe(AVAILABLE)
  })

  it('AC5: keeps booking fixture unchanged across repeated checks', () => {
    selectRoom('R301')
    expect(check('12:00', '13:00')).toBe(AVAILABLE)
    expect(check('10:30', '11:30')).toBe(OVERLAP)
    expect(check('11:00', '12:00')).toBe(AVAILABLE)
    expect(check('09:30', '10:00')).toBe(AVAILABLE)
  })

  it('F1: capacity exact — 30 attendees allowed, 31 not (Room 301)', () => {
    setAttendees(30)
    let opts = getRoomOptions()
    expect(opts.map((o) => o.value)).toContain('R301')

    setAttendees(31)
    opts = getRoomOptions()
    expect(opts.map((o) => o.value)).not.toContain('R301')
  })

  it('F2: projector + microphone gives only Main Hall 100', () => {
    toggleEquipment('projector', true)
    toggleEquipment('microphone', true)
    const opts = getRoomOptions()
    expect(opts.map((o) => o.value)).toEqual(['H100'])
  })

  it('F3: a blocked room is never available regardless of time slot', () => {
    toggleEquipment('microphone', true)
    expect(check('12:00', '13:00')).toBe(BLOCKED_H100)
    expect(check('14:00', '15:00')).toBe(BLOCKED_H100)
    expect(check('09:30', '10:30')).toBe(BLOCKED_H100)
  })

  it('F4: an impossible requirement (500 attendees) gives an empty list', () => {
    setAttendees(500)
    const opts = getRoomOptions()
    expect(opts).toHaveLength(0)
    expect(elements.result.textContent).toBe(NO_MATCH)
    expect(elements['check-btn'].disabled).toBe(true)
  })

  it('integration: 10:00-11:00 is Unavailable for Room 301 but Available for Computer Lab 210', () => {
    selectRoom('R301')
    expect(check('10:00', '11:00')).toBe(OVERLAP)
    selectRoom('L210')
    expect(check('10:00', '11:00')).toBe(AVAILABLE)
  })

  it('rejects empty time fields with a prompt', () => {
    selectRoom('R301')
    elements['start-time'].value = ''
    elements['end-time'].value = ''
    elements['check-btn'].click()
    expect(elements.result.textContent).toBe(EMPTY_FIELDS)
  })
})
