'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/types/src/display/api'
import { renderPageToCanvas, getPageTextContent, getViewport, type TextContent, type RenderTask } from '@/lib/pdfLoader'
import { cn } from '@/lib/utils'
import { Spinner } from '@/components/ui/spinner'

interface TextSelection {
  text: string
  x: number
  y: number
  width: number
  height: number
  pageNumber: number
  fontSize: number
}

interface PdfViewerProps {
  pdf: PDFDocumentProxy
  scale: number
  currentPage: number
  onTextSelect: (selection: TextSelection | null) => void
  className?: string
}

interface PageRendererProps {
  pdf: PDFDocumentProxy
  pageNumber: number
  scale: number
  onTextSelect: (selection: TextSelection | null) => void
}

function PageRenderer({ pdf, pageNumber, scale, onTextSelect }: PageRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const [page, setPage] = useState<PDFPageProxy | null>(null)
  const [textItems, setTextItems] = useState<TextContent[]>([])
  const [isRendering, setIsRendering] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadPage() {
      setIsRendering(true)
      try {
        const loadedPage = await pdf.getPage(pageNumber)
        if (cancelled) return
        setPage(loadedPage)

        const text = await getPageTextContent(loadedPage)
        if (cancelled) return
        setTextItems(text)
      } catch (error) {
        console.error(`Error loading page ${pageNumber}:`, error)
      }
    }

    loadPage()

    return () => {
      cancelled = true
    }
  }, [pdf, pageNumber])

  useEffect(() => {
    let cancelled = false

    async function renderPage() {
      if (!page || !canvasRef.current) return
      
      // Cancel any ongoing render task
      if (renderTaskRef.current && typeof renderTaskRef.current.cancel === 'function') {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null
      }
      
      setIsRendering(true)
      try {
        const task = renderPageToCanvas(page, canvasRef.current, scale)
        renderTaskRef.current = task
        await task.promise
        if (!cancelled) {
          setIsRendering(false)
        }
      } catch (error) {
        // Ignore cancellation errors (can be RenderingCancelledException or similar)
        if (
          error instanceof Error &&
          (error.message.includes('cancelled') ||
            error.message.includes('Rendering cancelled') ||
            error.name === 'RenderingCancelledException')
        ) {
          return
        }
        // Also ignore "Cannot use the same canvas" errors during cleanup
        if (error instanceof Error && error.message.includes('Cannot use the same canvas')) {
          return
        }
        console.error(`Error rendering page ${pageNumber}:`, error)
        if (!cancelled) {
          setIsRendering(false)
        }
      }
    }

    renderPage()

    return () => {
      cancelled = true
      if (renderTaskRef.current && typeof renderTaskRef.current.cancel === 'function') {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null
      }
    }
  }, [page, scale, pageNumber])

  const handleTextClick = useCallback(
    (item: TextContent, index: number) => {
      if (!page) return

      const viewport = getViewport(page, scale)
      // PDF coordinate system: origin at bottom-left
      // We pass unscaled coordinates for pdf-lib
      const pdfX = item.transform[4]
      const pdfY = item.transform[5]
      const fontSize = Math.abs(item.transform[0]) || 12

      console.log('[v0] Text clicked:', {
        text: item.str,
        pdfX,
        pdfY,
        fontSize,
        viewportHeight: viewport.height,
        scale,
        transform: item.transform,
      })

      onTextSelect({
        text: item.str,
        x: pdfX,
        y: pdfY,
        width: item.width,
        height: item.height || fontSize,
        pageNumber,
        fontSize,
      })
    },
    [page, scale, pageNumber, onTextSelect]
  )

  if (!page) {
    return (
      <div className="flex items-center justify-center h-96 bg-muted/30 rounded-lg">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  const viewport = getViewport(page, scale)

  return (
    <div
      className="relative bg-white shadow-lg rounded-sm mx-auto"
      style={{ width: viewport.width, height: viewport.height }}
    >
      <canvas ref={canvasRef} className="block" />
      
      {isRendering && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80">
          <Spinner className="w-6 h-6" />
        </div>
      )}
      
      {/* Text Layer Overlay */}
      <div
        ref={textLayerRef}
        className="absolute top-0 left-0 overflow-hidden"
        style={{ width: viewport.width, height: viewport.height }}
      >
        {textItems.map((item, index) => {
          if (!item.str.trim()) return null

          const tx = item.transform[4] * scale
          const ty = viewport.height - item.transform[5] * scale
          const fontSize = Math.abs(item.transform[0]) * scale
          const itemWidth = item.width * scale

          return (
            <button
              key={`${pageNumber}-${index}`}
              onClick={() => handleTextClick(item, index)}
              className="absolute cursor-text hover:bg-primary/20 transition-colors rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              style={{
                left: tx,
                top: ty - fontSize,
                fontSize: fontSize,
                width: itemWidth || 'auto',
                height: fontSize + 4,
                lineHeight: 1,
                whiteSpace: 'nowrap',
                color: 'transparent',
                userSelect: 'text',
              }}
              title="Click to edit this text"
            >
              {item.str}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function PdfViewer({
  pdf,
  scale,
  currentPage,
  onTextSelect,
  className,
}: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [visiblePages, setVisiblePages] = useState<number[]>([1])

  useEffect(() => {
    // For now, render all pages for simplicity
    // In production, implement virtualization for large PDFs
    const pages = Array.from({ length: pdf.numPages }, (_, i) => i + 1)
    setVisiblePages(pages)
  }, [pdf.numPages])

  return (
    <div
      ref={containerRef}
      className={cn('flex flex-col items-center gap-4 p-4 overflow-auto', className)}
    >
      {visiblePages.map((pageNum) => (
        <div key={pageNum} id={`page-${pageNum}`} className="relative">
          <PageRenderer
            pdf={pdf}
            pageNumber={pageNum}
            scale={scale}
            onTextSelect={onTextSelect}
          />
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-muted-foreground">
            Page {pageNum} of {pdf.numPages}
          </div>
        </div>
      ))}
    </div>
  )
}
