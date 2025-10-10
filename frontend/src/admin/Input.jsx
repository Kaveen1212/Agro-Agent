import React, { useState, useRef, useEffect } from 'react'

const API_BASE = import.meta.env.VITE_API_URL ?? 'https://700d75bcfd8a.ngrok-free.app'

function Input({ onSend, placement = 'fixed', autoFocus = false, offsetBottom = 0, isLoading = false, onFileUpload }) {
  const [value, setValue] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [pendingFile, setPendingFile] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isFixed = placement === 'fixed'
  const submitInProgressRef = useRef(false) // Prevent double-click

  const textareaRef = useRef(null)
  const MAX_ROWS = 6
  const LINE_HEIGHT_PX = 22

  // Disable during submission OR loading
  const isDisabled = isSubmitting || isLoading

  useEffect(() => {
    adjustTextareaHeight()
  }, [value, uploadedFiles])

  const adjustTextareaHeight = () => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    const maxHeight = MAX_ROWS * LINE_HEIGHT_PX
    const newHeight = Math.min(ta.scrollHeight, maxHeight)
    ta.style.height = newHeight + 'px'
    ta.style.overflowY = ta.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Prevent duplicate submissions with ref check
    if (submitInProgressRef.current || isSubmitting) return
    
    // Check if there's content to submit
    const trimmedValue = value.trim()
    if (!trimmedValue && !pendingFile) return

    // Set both state and ref immediately
    submitInProgressRef.current = true
    setIsSubmitting(true)

    try {
      // If there's a pending file, submit the file
      if (pendingFile) {
        const filePayload = pendingFile
        if (filePayload.type === 'pdf') {
          const formData = new FormData()
          formData.append('file', filePayload.file)
          const res = await fetch(`${API_BASE}/api/upload_pdf`, {
            method: 'POST',
            body: formData
          })
          const data = res.ok ? await res.json() : null
          await onFileUpload?.({
            type: 'pdf',
            name: filePayload.name,
            server: data
          })
        } else if (filePayload.type === 'excel') {
          const formData = new FormData()
          formData.append('file', filePayload.file)
          const res = await fetch(`${API_BASE}/api/upload_xlsx`, {
            method: 'POST',
            body: formData
          })
          const data = res.ok ? await res.json() : null
          await onFileUpload?.({
            type: 'excel',
            name: filePayload.name,
            server: data
          })
        } else {
          // text / markdown
          await onFileUpload?.({
            type: 'text',
            name: filePayload.name,
            content: filePayload.content
          })
        }
        setPendingFile(null)
        setUploadedFiles((prev) => prev.filter((f) => f.id !== filePayload.id))
        setValue('')
      } else {
        // Otherwise normal text send
        await onSend?.(trimmedValue)
        setValue('')
      }
    } catch (err) {
      console.error('Submit error:', err)
    } finally {
      // Small delay to prevent immediate re-enable
      setTimeout(() => {
        submitInProgressRef.current = false
        setIsSubmitting(false)
      }, 500)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isDisabled && !submitInProgressRef.current && (value.trim() || pendingFile)) {
        const fakeEvent = { preventDefault: () => {} }
        handleSubmit(fakeEvent)
      }
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    const id = Date.now() + Math.random()
    const isPdf = file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')
    const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                    file.type === 'application/vnd.ms-excel' ||
                    file.name?.toLowerCase().endsWith('.xlsx') ||
                    file.name?.toLowerCase().endsWith('.xls')

    try {
      if (isPdf) {
        // For PDFs: save pending file and show in UI
        const item = {
          id,
          name: file.name,
          size: file.size,
          type: 'pdf',
          server: null,
        }
        setUploadedFiles((prev) => [...prev, item])
        setPendingFile({
          id,
          file,
          name: file.name,
          type: 'pdf'
        })
      } else if (isExcel) {
        // For Excel files: save pending file and show in UI
        const item = {
          id,
          name: file.name,
          size: file.size,
          type: 'excel',
          server: null,
        }
        setUploadedFiles((prev) => [...prev, item])
        setPendingFile({
          id,
          file,
          name: file.name,
          type: 'excel'
        })
      } else {
        // For text/markdown: read locally and prefill textarea
        const text = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsText(file)
        })
        const item = {
          id,
          name: file.name,
          size: file.size,
          type: file.type || 'text',
          server: null,
        }
        setUploadedFiles((prev) => [...prev, item])
        setPendingFile({ 
          id, 
          name: file.name, 
          type: 'text', 
          content: String(text ?? '') 
        })
        setValue(String(text ?? ''))
      }
    } catch (err) {
      console.error('File read error:', err)
    }
    e.target.value = ''
  }

  const removeFile = (id) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== id))
    if (pendingFile?.id === id) {
      setPendingFile(null)
      setValue('')
    }
  }

  const containerClass = uploadedFiles.length === 0
    ? 'w-full bg-[#303030] border border-gray-700 rounded-full shadow-md p-2 lg:p-2 xl:p-3 flex items-center gap-3'
    : 'w-full bg-[#303030] border border-gray-700 rounded-3xl shadow-md p-2 lg:p-2 xl:p-3 flex flex-col gap-3'

  return (
    <div
      className={isFixed
        ? 'fixed left-0 w-full flex justify-center px-4 pb-4 z-20'
        : 'w-full'
      }
      style={isFixed ? { bottom: offsetBottom } : undefined}
    >
      <form onSubmit={handleSubmit} className={isFixed ? 'w-full max-w-6xl mx-auto' : 'w-full'}>
        <div className={containerClass}>
          {/* Top row: uploaded files as chips */}
          {uploadedFiles.length > 0 && (
            <div className="w-full px-3 py-2 flex items-center gap-3 overflow-x-auto">
              {uploadedFiles.map((f) => (
                <div key={f.id} className="flex items-center bg-[#333] border border-gray-600 rounded-full px-3 py-1 text-sm text-white whitespace-nowrap">
                  <div className="w-6 h-6 bg-[#b64242] rounded-full flex items-center justify-center text-xs font-semibold mr-2">
                    {f.name?.split('.').pop()?.slice(0, 1)?.toUpperCase()}
                  </div>
                  <div className="max-w-[220px] truncate">{f.name}</div>
                  <button 
                    type="button" 
                    onClick={() => removeFile(f.id)} 
                    aria-label="Remove file" 
                    className="ml-2 text-gray-300 hover:text-white"
                    disabled={isDisabled}
                  >
                    <svg width="12" height="12" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Bottom row: input area */}
          <div className='w-full flex items-center gap-3'>
            <label className={`flex items-center justify-center w-8 h-8 rounded-full bg-transparent text-gray-300 shrink-0 ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
              <input
                type="file"
                className="hidden"
                onChange={handleFileChange}
                disabled={isDisabled}
                accept=".pdf,.txt,.md,.doc,.docx,.xlsx,.xls"
              />
              <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M9.33496 16.5V10.665H3.5C3.13273 10.665 2.83496 10.3673 2.83496 10C2.83496 9.63273 3.13273 9.33496 3.5 9.33496H9.33496V3.5C9.33496 3.13273 9.63273 2.83496 10 2.83496C10.3673 2.83496 10.665 3.13273 10.665 3.5V9.33496H16.5C16.8673 9.33496 17.165 9.63273 17.165 10C17.165 10.3673 16.8673 10.665 16.5 10.665H10.665V16.5C10.665 16.8673 10.3673 17.165 10 17.165C9.63273 17.165 9.33496 16.8673 9.33496 16.5Z" />
              </svg>
            </label>

            <div className="flex-1 min-w-0">
              <textarea
                ref={textareaRef}
                rows={1}
                placeholder={isDisabled ? 'Processing...' : 'Ask anything'}
                className={`w-full bg-transparent text-[#dcdcdc] placeholder:text-gray-400 py-1 resize-none border-none focus:outline-none ${!value ? 'mt-1' : ''}`}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus={autoFocus}
                disabled={isDisabled}
                style={{
                  fontFamily: 'playfair-display-500, "Playfair Display", serif',
                  lineHeight: LINE_HEIGHT_PX + 'px',
                  maxHeight: (MAX_ROWS * LINE_HEIGHT_PX) + 'px',
                  overflowY: 'hidden',
                  padding: 0,
                  minHeight: uploadedFiles.length === 0 ? '10px' : undefined,
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                aria-label="Send"
                disabled={isDisabled || (!value.trim() && !pendingFile)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                  isDisabled || (!value.trim() && !pendingFile)
                    ? 'bg-gray-500 text-gray-300 cursor-not-allowed opacity-60'
                    : 'bg-white text-black hover:scale-[0.98]'
                }`}
              >
                {isDisabled ? (
                  <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="M8.99992 16V6.41407L5.70696 9.70704C5.31643 10.0976 4.68342 10.0976 4.29289 9.70704C3.90237 9.31652 3.90237 8.6835 4.29289 8.29298L9.29289 3.29298L9.36907 3.22462C9.76184 2.90427 10.3408 2.92686 10.707 3.29298L15.707 8.29298L15.7753 8.36915C16.0957 8.76192 16.0731 9.34092 15.707 9.70704C15.3408 10.0732 14.7618 10.0958 14.3691 9.7754L14.2929 9.70704L10.9999 6.41407V16C10.9999 16.5523 10.5522 17 9.99992 17C9.44764 17 8.99992 16.5523 8.99992 16Z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}

export default Input