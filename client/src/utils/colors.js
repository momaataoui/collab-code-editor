// Palette de couleurs contrastées sur thème sombre pour distinguer les participants
const PARTICIPANT_COLORS = [
  '#4ec9b0',
  '#4fc1ff',
  '#ce9178',
  '#dcdcaa',
  '#c586c0',
  '#9cdcfe',
]

export function getColorIndex(id = '') {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return hash % PARTICIPANT_COLORS.length
}

export function getParticipantColor(id) {
  return PARTICIPANT_COLORS[getColorIndex(id)]
}
