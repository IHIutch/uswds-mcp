export function hexToRgb(hex) {
  const channels = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16))
  return `rgb(${channels.join(', ')})`
}
