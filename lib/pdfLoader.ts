import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy, PDFPageProxy, TextItem } from 'pdfjs-dist/types/src/display/api'

// Configure PDF.js worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`
}

export interface TextContent {
  str: string
  transform: number[]
  width: number
  height: number
  fontName: string
  hasEOL: boolean
}

export interface PageTextContent {
  pageNumber: number
  items: TextContent[]
}

export async function loadPdfDocument(file: File): Promise<PDFDocumentProxy> {
  const arrayBuffer = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
  return await loadingTask.promise
}

export async function loadPdfFromArrayBuffer(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({ data })
  return await loadingTask.promise
}

export async function getPage(pdf: PDFDocumentProxy, pageNumber: number): Promise<PDFPageProxy> {
  return await pdf.getPage(pageNumber)
}

export async function getPageTextContent(page: PDFPageProxy): Promise<TextContent[]> {
  const textContent = await page.getTextContent()
  return textContent.items
    .filter((item): item is TextItem => 'str' in item)
    .map((item) => ({
      str: item.str,
      transform: item.transform,
      width: item.width,
      height: item.height,
      fontName: item.fontName,
      hasEOL: item.hasEOL,
    }))
}

export interface RenderTask {
  promise: Promise<void>
  cancel: () => void
}

export function renderPageToCanvas(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale: number = 1.5
): RenderTask {
  const viewport = page.getViewport({ scale })
  const context = canvas.getContext('2d')
  
  if (!context) {
    throw new Error('Unable to get canvas context')
  }

  // Clear the canvas before rendering
  context.clearRect(0, 0, canvas.width, canvas.height)

  canvas.width = viewport.width
  canvas.height = viewport.height

  const renderContext = {
    canvasContext: context,
    viewport: viewport,
  }

  const renderTask = page.render(renderContext)

  return {
    promise: renderTask.promise,
    cancel: () => renderTask.cancel(),
  }
}

export function getViewport(page: PDFPageProxy, scale: number) {
  return page.getViewport({ scale })
}
