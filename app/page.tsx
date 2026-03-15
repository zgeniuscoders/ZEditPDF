'use client'

import { useState, useCallback } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api'
import { FileUploader } from '@/components/FileUploader'
import { PdfEditor } from '@/components/PdfEditor'
import { loadPdfDocument } from '@/lib/pdfLoader'
import { FileText } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'

export default function Home() {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFileSelect = useCallback(async (file: File) => {
    setIsLoading(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const loadedPdf = await loadPdfDocument(file)
      
      setPdfBytes(arrayBuffer)
      setPdf(loadedPdf)
      setFileName(file.name)
    } catch (err) {
      console.error('Error loading PDF:', err)
      setError('Failed to load PDF. Please make sure the file is a valid PDF document.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const handleReset = useCallback(() => {
    setPdf(null)
    setPdfBytes(null)
    setFileName('')
    setError(null)
  }, [])

  // Show editor if PDF is loaded
  if (pdf && pdfBytes) {
    return (
      <PdfEditor
        pdf={pdf}
        originalPdfBytes={pdfBytes}
        fileName={fileName}
        onReset={handleReset}
      />
    )
  }

  // Show upload screen
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-2">
            <FileText className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            PDF Editor
          </h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            Upload a PDF file to view, edit text, and download the modified document.
          </p>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <Spinner className="w-10 h-10" />
            <p className="text-muted-foreground">Loading PDF...</p>
          </div>
        ) : (
          <FileUploader onFileSelect={handleFileSelect} />
        )}

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-center">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {/* Features List */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-8">
          <FeatureCard
            title="View PDFs"
            description="Render and navigate through PDF pages with zoom support"
          />
          <FeatureCard
            title="Edit Text"
            description="Click on any text to select and modify it"
          />
          <FeatureCard
            title="Download"
            description="Export your edited PDF with all changes preserved"
          />
        </div>
      </div>
    </main>
  )
}

function FeatureCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="p-4 rounded-xl border border-border bg-card/50">
      <h3 className="font-medium text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  )
}
