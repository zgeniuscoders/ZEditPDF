'use client'

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api'
import { renderPageToCanvas, type RenderTask } from '@/lib/pdfLoader'
import { cn } from '@/lib/utils'
import { Spinner } from '@/components/ui/spinner'

interface PageThumbnailsProps {
  pdf: PDFDocumentProxy
  currentPage: number
  onPageSelect: (page: number) => void
}

interface ThumbnailProps {
  pdf: PDFDocumentProxy
  pageNumber: number
  isActive: boolean
  onClick: () => void
}

function Thumbnail({ pdf, pageNumber, isActive, onClick }: ThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function renderThumbnail() {
      // Cancel any ongoing render task
      if (renderTaskRef.current && typeof renderTaskRef.current.cancel === 'function') {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null
      }

      setIsLoading(true)
      try {
        const page = await pdf.getPage(pageNumber)
        if (cancelled || !canvasRef.current) return
        const task = renderPageToCanvas(page, canvasRef.current, 0.3)
        renderTaskRef.current = task
        await task.promise
        if (!cancelled) {
          setIsLoading(false)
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
        console.error(`Error rendering thumbnail for page ${pageNumber}:`, error)
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    renderThumbnail()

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
  }, [pdf, pageNumber])

  return (
    <button
      onClick={onClick}
      className={cn(
        'relative w-full p-2 rounded-lg transition-all duration-200 group',
        isActive
          ? 'bg-primary/10 ring-2 ring-primary'
          : 'hover:bg-muted'
      )}
      aria-label={`Go to page ${pageNumber}`}
      aria-current={isActive ? 'page' : undefined}
    >
      <div className="relative aspect-[8.5/11] bg-white rounded shadow-sm overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full object-contain" />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted/50">
            <Spinner className="h-4 w-4" />
          </div>
        )}
      </div>
      <span
        className={cn(
          'block mt-1.5 text-xs font-medium text-center transition-colors',
          isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
        )}
      >
        {pageNumber}
      </span>
    </button>
  )
}

export function PageThumbnails({ pdf, currentPage, onPageSelect }: PageThumbnailsProps) {
  const pages = Array.from({ length: pdf.numPages }, (_, i) => i + 1)

  return (
    <div className="p-3 space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-2 mb-3">
        Pages
      </h2>
      {pages.map((pageNum) => (
        <Thumbnail
          key={pageNum}
          pdf={pdf}
          pageNumber={pageNum}
          isActive={pageNum === currentPage}
          onClick={() => onPageSelect(pageNum)}
        />
      ))}
    </div>
  )
}
