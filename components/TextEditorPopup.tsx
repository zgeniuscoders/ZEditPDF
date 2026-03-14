'use client'

import { useState, useEffect, useRef } from 'react'
import { X, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface TextSelection {
  text: string
  x: number
  y: number
  width: number
  height: number
  pageNumber: number
  fontSize: number
}

interface TextEditorPopupProps {
  selection: TextSelection
  onConfirm: (originalText: string, newText: string, selection: TextSelection) => void
  onCancel: () => void
}

export function TextEditorPopup({ selection, onConfirm, onCancel }: TextEditorPopupProps) {
  const [editedText, setEditedText] = useState(selection.text)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setEditedText(selection.text)
    // Focus the input after a brief delay to ensure it's rendered
    setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 50)
  }, [selection.text])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editedText !== selection.text) {
      onConfirm(selection.text, editedText, selection)
    } else {
      onCancel()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-card border border-border rounded-xl shadow-2xl p-5 w-full max-w-md mx-4 animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-labelledby="edit-text-title"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 id="edit-text-title" className="text-lg font-semibold text-foreground">
            Edit Text
          </h3>
          <Button
            variant="ghost"
            size="icon"
            onClick={onCancel}
            className="h-8 w-8 rounded-full"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="edit-input" className="text-sm font-medium text-muted-foreground">
              Page {selection.pageNumber}
            </label>
            <Input
              ref={inputRef}
              id="edit-input"
              type="text"
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full text-base"
              placeholder="Enter new text..."
            />
          </div>
          
          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 gap-2"
              disabled={!editedText.trim()}
            >
              <Check className="h-4 w-4" />
              Apply
            </Button>
          </div>
        </form>
        
        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Original: <span className="font-mono text-foreground/70">{selection.text}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
