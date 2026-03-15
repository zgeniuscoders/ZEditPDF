import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

export interface TextEdit {
  pageNumber: number
  originalText: string
  newText: string
  x: number
  y: number
  fontSize: number
  fontName?: string
}

export interface PdfEditResult {
  pdfBytes: Uint8Array
  success: boolean
  error?: string
}

export async function loadPdfForEditing(file: File): Promise<PDFDocument> {
  const arrayBuffer = await file.arrayBuffer()
  return await PDFDocument.load(arrayBuffer)
}

export async function loadPdfFromBytes(bytes: ArrayBuffer): Promise<PDFDocument> {
  return await PDFDocument.load(bytes)
}

export async function applyTextEdits(
  originalPdfBytes: ArrayBuffer,
  edits: TextEdit[]
): Promise<PdfEditResult> {
  try {
    const pdfDoc = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true })
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica)
    
    for (const edit of edits) {
      const pages = pdfDoc.getPages()
      const page = pages[edit.pageNumber - 1]
      
      if (!page) continue
      
      const { height, width } = page.getSize()
      
      // PDF coordinates: origin at bottom-left, y increases upward
      // edit.y from PDF.js is already in PDF coordinate space (bottom-left origin)
      // The text baseline is at edit.y, so we position there directly
      const rectX = edit.x - 2
      const rectY = edit.y - 2
      const rectWidth = Math.max(edit.originalText.length * edit.fontSize * 0.6, edit.newText.length * edit.fontSize * 0.6) + 4
      const rectHeight = edit.fontSize + 4

      console.log('[v0] Applying edit:', {
        originalText: edit.originalText,
        newText: edit.newText,
        editX: edit.x,
        editY: edit.y,
        fontSize: edit.fontSize,
        pageHeight: height,
        pageWidth: width,
        rectX,
        rectY,
        rectWidth,
        rectHeight,
      })
      
      // Draw white rectangle to cover original text
      page.drawRectangle({
        x: rectX,
        y: rectY,
        width: rectWidth,
        height: rectHeight,
        color: rgb(1, 1, 1),
      })
      
      // Draw new text at the same position
      page.drawText(edit.newText, {
        x: edit.x,
        y: edit.y,
        size: edit.fontSize,
        font: helveticaFont,
        color: rgb(0, 0, 0),
      })
    }
    
    const pdfBytes = await pdfDoc.save()
    
    return {
      pdfBytes,
      success: true,
    }
  } catch (error) {
    return {
      pdfBytes: new Uint8Array(),
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

export async function savePdf(pdfDoc: PDFDocument): Promise<Uint8Array> {
  return await pdfDoc.save()
}

export function downloadPdf(pdfBytes: Uint8Array, filename: string = 'edited.pdf'): void {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
