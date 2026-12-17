const utf8Decoder = new TextDecoder('utf-8', { fatal: true })

// Decodes a text subscription header (profile-title, profile-web-page-name, announce). The value
// is either `base64:<UTF-8 in base64>` or plain text. Node's HTTP parser reads header values as
// latin1 (one character per byte), so plain UTF-8 text such as Cyrillic arrives garbled and is
// decoded again from its bytes. A value that is not valid UTF-8 is kept as it arrived.
export function decodeHeaderText(value: string): string {
  if (value.startsWith('base64:')) {
    return Buffer.from(value.slice(7), 'base64').toString('utf-8')
  }
  // Pure ASCII needs nothing; a character above U+00FF cannot come from the latin1 parser.
  if (!/[\u0080-ÿ]/.test(value) || /[Ā-￿]/.test(value)) {
    return value
  }
  try {
    return utf8Decoder.decode(Buffer.from(value, 'latin1'))
  } catch {
    return value
  }
}
