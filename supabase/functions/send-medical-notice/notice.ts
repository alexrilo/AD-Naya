export const MAX_BYTES = 5 * 1024 * 1024
export type SheetType = 'pdf' | 'jpg' | 'png'
export type SheetError = 'invalid-sheet' | 'too-large'
export type MailResult = 'accepted' | 'unavailable' | 'unconfirmed' |
  'reconnect' | 'mail-key' | 'mail-rejected'
export type NoticeResult = MailResult | 'setup-required' |
  'unauthenticated' | 'forbidden' | 'changed' | 'invalid-request' | SheetError

export function composeNotice(firstName: string) {
  return {
    subject: 'Tu cita para el reconocimiento médico · AD Naya',
    text: [
      '¡Hola, ' + firstName.trim() + '!',
      'La Federación ya nos ha confirmado tu cita para pasar el reconocimiento médico. En la ficha que te adjuntamos encontrarás el día, la hora y el lugar.',
      'Si no puedes acudir, avísanos cuanto antes para que podamos pedir otra cita.',
      'Un saludo,\nDirección deportiva del AD Naya',
    ].join('\n\n'),
  }
}

export async function validateSheet(file: File): Promise<SheetType | SheetError> {
  if (file.size > MAX_BYTES) return 'too-large'
  if (file.size < 12) return 'invalid-sheet'
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const tail = new Uint8Array(await file.slice(-1024).arrayBuffer())
  const matches = (mime: string) => !file.type || file.type === mime || file.type === 'application/octet-stream'
  if (matches('application/pdf') && new TextDecoder().decode(head).startsWith('%PDF-')
    && new TextDecoder().decode(tail).trimEnd().endsWith('%%EOF')) return 'pdf'
  if (matches('image/jpeg') && head[0] === 255 && head[1] === 216 && head[2] === 255
    && tail.at(-2) === 255 && tail.at(-1) === 217) return 'jpg'
  if (matches('image/png') && head.join() === '137,80,78,71,13,10,26,10'
    && tail.slice(-8).join() === '73,69,78,68,174,66,96,130') return 'png'
  return 'invalid-sheet'
}
