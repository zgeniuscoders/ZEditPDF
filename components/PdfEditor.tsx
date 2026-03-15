'use client'

import { useState, useCallback, useRef } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api'
import { PdfViewer } from './PdfViewer'
import { TextEditorPopup } from './TextEditorPopup'
import { PageThumbnails } from './PageThumbnails'
import { applyTextEdits, downloadPdf, type TextEdit } from '@/lib/pdfEditor'
import { loadPdfFromArrayBuffer } from '@/lib/pdfLoader'
import {
  ZoomIn,
  ZoomOut,
  Download,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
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

interface PdfEditorProps {
  pdf: PDFDocumentProxy
  originalPdfBytes: ArrayBuffer
  fileName: string
  onReset: () => void
}

const MIN_SCALE = 0.5
const MAX_SCALE = 3
const SCALE_STEP = 0.25

export function PdfEditor({ pdf, originalPdfBytes, fileName, onReset }: PdfEditorProps) {
  const [currentPdf, setCurrentPdf] = useState<PDFDocumentProxy>(pdf)
  const [currentPdfBytes, setCurrentPdfBytes] = useState<ArrayBuffer>(originalPdfBytes)
  const [scale, setScale] = useState(1.2)
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedText, setSelectedText] = useState<TextSelection | null>(null)
  const [edits, setEdits] = useState<TextEdit[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [showThumbnails, setShowThumbnails] = useState(true)
  const viewerRef = useRef<HTMLDivElement>(null)

  const handleZoomIn = useCallback(() => {
    setScale((s) => Math.min(s + SCALE_STEP, MAX_SCALE))
  }, [])

  const handleZoomOut = useCallback(() => {
    setScale((s) => Math.max(s - SCALE_STEP, MIN_SCALE))
  }, [])

  const handleTextSelect = useCallback((selection: TextSelection | null) => {
    setSelectedText(selection)
  }, [])

  const handleEditConfirm = useCallback(
    async (originalText: string, newText: string, selection: TextSelection) => {
      const newEdit: TextEdit = {
        pageNumber: selection.pageNumber,
        originalText,
        newText,
        x: selection.x,
        y: selection.y,
        fontSize: selection.fontSize,
      }

      const updatedEdits = [...edits, newEdit]
      setEdits(updatedEdits)

      // Apply all edits and re-render
      setIsSaving(true)
      try {
        const result = await applyTextEdits(originalPdfBytes, updatedEdits)
        if (result.success) {
          const newPdfBytes = result.pdfBytes.buffer as ArrayBuffer
          setCurrentPdfBytes(newPdfBytes)
          const newPdf = await loadPdfFromArrayBuffer(newPdfBytes)
          setCurrentPdf(newPdf)
        }
      } catch (error) {
        console.error('Error applying edit:', error)
      } finally {
        setIsSaving(false)
        setSelectedText(null)
      }
    },
    [edits, originalPdfBytes]
  )

  const handleEditCancel = useCallback(() => {
    setSelectedText(null)
  }, [])

  const handleDownload = useCallback(() => {
    const bytes = new Uint8Array(currentPdfBytes)
    const editedFileName = fileName.replace('.pdf', '_edited.pdf')
    downloadPdf(bytes, editedFileName)
  }, [currentPdfBytes, fileName])

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page)
    // Scroll to the page
    const pageElement = document.getElementById(`page-${page}`)
    if (pageElement) {
      pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      handlePageChange(currentPage - 1)
    }
  }, [currentPage, handlePageChange])

  const handleNextPage = useCallback(() => {
    if (currentPage < currentPdf.numPages) {
      handlePageChange(currentPage + 1)
    }
  }, [currentPage, currentPdf.numPages, handlePageChange])

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Toolbar */}
      <header className="flex items-center justify-between px-4 h-14 border-b border-border bg-card shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onReset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">New File</span>
          </Button>
          
          <div className="h-6 w-px bg-border" />
          
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomOut}
              disabled={scale <= MIN_SCALE}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="w-16 text-center text-sm text-muted-foreground font-medium">
              {Math.round(scale * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomIn}
              disabled={scale >= MAX_SCALE}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground truncate max-w-48">
            {fileName}
          </span>
          {edits.length > 0 && (
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
              {edits.length} edit{edits.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowThumbnails(!showThumbnails)}
            aria-label={showThumbnails ? 'Hide thumbnails' : 'Show thumbnails'}
            className={cn(showThumbnails && 'bg-muted')}
          >
            <FileText className="h-4 w-4" />
          </Button>
          
          <Button
            onClick={handleDownload}
            disabled={isSaving}
            className="gap-2"
          >
            {isSaving ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Download</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Thumbnails Sidebar */}
        {showThumbnails && (
          <aside className="w-48 border-r border-border bg-muted/30 shrink-0 overflow-auto">
            <PageThumbnails
              pdf={currentPdf}
              currentPage={currentPage}
              onPageSelect={handlePageChange}
            />
          </aside>
        )}

        {/* PDF Viewer */}
        <main ref={viewerRef} className="flex-1 overflow-auto bg-muted/50">
          <PdfViewer
            pdf={currentPdf}
            scale={scale}
            currentPage={currentPage}
            onTextSelect={handleTextSelect}
          />
        </main>
      </div>

      {/* Page Navigation Footer */}
      <footer className="flex items-center justify-center gap-4 h-12 border-t border-border bg-card shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={handlePrevPage}
          disabled={currentPage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm text-muted-foreground">
          Page <span className="font-medium text-foreground">{currentPage}</span> of{' '}
          <span className="font-medium text-foreground">{currentPdf.numPages}</span>
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleNextPage}
          disabled={currentPage >= currentPdf.numPages}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>

      {/* Text Editor Popup */}
      {selectedText && (
        <TextEditorPopup
          selection={selectedText}
          onConfirm={handleEditConfirm}
          onCancel={handleEditCancel}
        />
      )}

      {/* Saving Overlay */}
      {isSaving && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/50 backdrop-blur-sm">
          <div className="flex items-center gap-3 bg-card border border-border rounded-lg px-6 py-4 shadow-lg">
            <Spinner className="h-5 w-5" />
            <span className="text-sm font-medium">Applying changes...</span>
          </div>
        </div>
      )}
    </div>
  )
}
