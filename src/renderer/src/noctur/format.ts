// Noctur: byte amounts in a fixed number of characters, so a monospace readout keeps its width
// as values change (for example "0.00 B/s" to "11.4 MB/s"). Pair with white-space: pre.

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

export function fixedBytes(bytes: number, perSecond = false): string {
  let v = Math.max(0, bytes || 0)
  let i = 0
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024
    i++
  }
  // Always 4 characters: 0.00 to 9.99, 10.0 to 99.9, then 100 to 1023. The format is chosen after
  // rounding, so 9.999 shows as "10.0", not "10.00".
  const num = [2, 1].map((d) => v.toFixed(d)).find((n) => n.length <= 4) ?? v.toFixed(0)
  const unit = perSecond ? `${UNITS[i]}/s` : UNITS[i]
  // The unit is padded after it, where the space does not show ("0.00 B/s " beside "1.20 KB/s");
  // padded before, "0.00  B/s" would show a double space.
  return `${num.padStart(4, ' ')} ${unit.padEnd(perSecond ? 4 : 2, ' ')}`
}
