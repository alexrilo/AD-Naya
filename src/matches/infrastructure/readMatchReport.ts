import { createWorker, OEM, PSM } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import type { MatchReport, ReportSide } from '../application/matchReport'
import { mergeReportPages } from '../application/mergeReportPages'
import type { ReportPage, ReportSection } from '../application/mergeReportPages'
import { extractReportPage, readMinute } from './reportLayout'
import type { ReportBox, ReportWord } from './reportLayout'

function prepareMinute(source: HTMLCanvasElement, box: ReportBox) {
  const scale = 8
  const border = 16
  const canvas = document.createElement('canvas')
  const width = box.right - box.left
  const height = box.bottom - box.top
  canvas.width = Math.ceil(width * scale) + border * 2
  canvas.height = Math.ceil(height * scale) + border * 2
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw Error('Canvas unavailable')
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, box.left, box.top, width, height, border, border, width * scale, height * scale)
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < image.data.length; i += 4) {
    const tone = (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3
    // Drop the light JPEG halo between the minute digits and the apostrophe.
    image.data[i] = image.data[i + 1] = image.data[i + 2] = tone > 135 ? 255 : Math.max(0, (tone - 65) * 1.55)
  }
  context.putImageData(image, 0, 0)
  return canvas
}

async function prepareImage(file: File) {
  const image = await createImageBitmap(file)
  try {
    const reduction = Math.min(1, 1800 / Math.max(image.width, image.height))
    const original = document.createElement('canvas')
    original.width = Math.round(image.width * reduction)
    original.height = Math.round(image.height * reduction)
    const context = original.getContext('2d', { willReadFrequently: true })
    if (!context) throw Error('Canvas unavailable')
    context.fillStyle = 'white'
    context.fillRect(0, 0, original.width, original.height)
    context.drawImage(image, 0, 0, original.width, original.height)
    const pixels = context.getImageData(0, 0, original.width, original.height)

    const scale = Math.min(4, Math.max(1, 2900 / Math.max(original.width, original.height)))
    const scan = document.createElement('canvas')
    scan.width = Math.round(original.width * scale)
    scan.height = Math.round(original.height * scale)
    const scanContext = scan.getContext('2d', { willReadFrequently: true })
    if (!scanContext) throw Error('Canvas unavailable')
    scanContext.imageSmoothingQuality = 'high'
    scanContext.drawImage(original, 0, 0, scan.width, scan.height)
    const bitmap = scanContext.getImageData(0, 0, scan.width, scan.height)
    for (let i = 0; i < bitmap.data.length; i += 4) {
      const tone = 0.299 * bitmap.data[i] + 0.587 * bitmap.data[i + 1] + 0.114 * bitmap.data[i + 2]
      const sharpened = tone > 210 ? 255 : Math.max(0, (tone - 80) * 1.65)
      bitmap.data[i] = bitmap.data[i + 1] = bitmap.data[i + 2] = sharpened
    }
    scanContext.putImageData(bitmap, 0, 0)
    return { scan, pixels, original }
  } finally {
    image.close()
  }
}

export async function readMatchReport(
  files: File[],
  side: ReportSide,
  onProgress: (progress: string) => void,
  signal: AbortSignal,
): Promise<MatchReport> {
  onProgress('Preparando el lector…')
  const worker = await createWorker('spa', OEM.LSTM_ONLY, { workerPath, errorHandler: () => undefined })
  try {
    signal.throwIfAborted()
    const pages: ReportPage[] = []
    let section: ReportSection | undefined
    let goals = false
    for (const [index, file] of files.entries()) {
      signal.throwIfAborted()
      onProgress(`Leyendo imagen ${index + 1} de ${files.length}…`)
      const { scan, pixels, original } = await prepareImage(file)
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, tessedit_char_whitelist: '' })
      const { data } = await worker.recognize(scan, {}, { blocks: true })
      signal.throwIfAborted()
      const scaleX = pixels.width / scan.width
      const scaleY = pixels.height / scan.height
      const words: ReportWord[] = (data.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) => line.words.map((word) => ({
          text: word.text, confidence: word.confidence, x: (word.bbox.x0 + word.bbox.x1) * scaleX / 2,
          y: (word.bbox.y0 + word.bbox.y1) * scaleY / 2,
        })))))
      const page = extractReportPage(pixels, words, side, { section, goals })
      if (page.missingMinutes.length) {
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: "0123456789+'" })
        for (const { box, change } of page.missingMinutes) {
          signal.throwIfAborted()
          const minute = await worker.recognize(prepareMinute(original, box))
          if (minute.data.confidence >= 65) change.minute = readMinute(minute.data.text.trim())
        }
      }
      pages.push(page)
      section = page.sections.at(-1) ?? section
      goals = page.continuesGoals
    }
    return mergeReportPages(pages)
  } finally {
    await worker.terminate()
  }
}
