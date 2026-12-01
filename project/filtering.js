export function matchesRequirements(room, { attendees = 0, equipment = [] } = {}) {
  if (room.capacity < attendees) return false
  return equipment.every((item) => room.equipment.includes(item))
}
