// ...existing code...
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from './Navbar' // adjust path if different
import Footer from './Footer' // adjust path if different
import ChatBody from './ChatBody'
import Input from './Input'

const API_BASE = import.meta.env.VITE_API_URL ?? 'https://700d75bcfd8a.ngrok-free.app'

function Background() {
  const [messages, setMessages] = useState([])
  const [previousMessages, setPreviousMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [abortController, setAbortController] = useState(null)
  const navigate = useNavigate()

  const handleSend = async (text, uploadedData = null, messageData = null) => {
    const content = text.trim()
    if (!content && !messageData?.image) return

    // append user message with image data if present
    const userMsg = {
      role: 'user',
      content,
      timestamp: new Date(),
      image: messageData?.image || null
    }
    setMessages(prev => [...prev, userMsg])

    // create abort controller for cancellable request
    const controller = new AbortController()
    setAbortController(controller)
    setIsLoading(true)

    try {
      // Check if there's an image uploaded (already uploaded by Input component)
      if (messageData?.image && uploadedData) {
        // Image was already analyzed, just show the result
        const analysisText = uploadedData.analysis_text || uploadedData.analysis_response?.analysis || 'Analysis completed'
        const aiMsg = {
          role: 'assistant',
          content: analysisText,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, aiMsg])
      } else {
        // Regular text-only message - use normal chat endpoint
        const res = await fetch(`${API_BASE}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: content, history: messages }),
          signal: controller.signal
        })

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }

        const data = await res.json()
        // assume API returns { content: '...' }
        const aiMsg = { role: 'assistant', content: data.content ?? 'No response', timestamp: new Date() }
        setMessages(prev => [...prev, aiMsg])
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessages(prev => [...prev, { role: 'assistant', content: 'AI response was stopped by user.', timestamp: new Date(), cancelled: true }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, something went wrong. Please try again.', timestamp: new Date(), error: true }])
      }
    } finally {
      setIsLoading(false)
      setAbortController(null)
    }
  }

  const handleStop = () => {
    if (abortController) {
      abortController.abort()
    }
    // immediate UI update handled in catch/finally of handleSend; ensure loading state cleared
    setIsLoading(false)
    setAbortController(null)
  }

  const handleNewChat = () => {
    setPreviousMessages(messages)
    setMessages([])
  }

  // Footer height used to offset the fixed input
  const FOOTER_H = 64

  return (
    <div className='fixed inset-0 flex flex-col bg-[#fffaef]'>
      <Navbar onNewChat={handleNewChat} hideTitle={messages.length > 0} />

      {/* Admin button in the top-right */}
      <button
        type="button"
        title="Admin"
        onClick={() => navigate('/admin')}
        className="absolute top-4 right-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 bg-[#6C7C59] text-white text-sm font-medium rounded-md shadow hover:opacity-90 focus:outline-none cursor-pointer"
      >
        Admin
      </button>

      {messages.length === 0 ? (
        <div className='flex-1 flex flex-col items-center justify-center px-4 relative'>
          {/* Existing content with higher z-index - input width preserved */}
          <div className='relative z-10 w-full flex flex-col items-center'>
            <h1 className='text-[#6C7C59] text-xl lg:text-4xl xl:text-5xl font-bold text-center playfair-display-500'>
              Welcome To The Agronomists Agent
            </h1>
            <div className='mt-5 w-full max-w-5xl lg:max-w-4xl xl:max-w-5xl'>
              <Input onSend={handleSend} onStop={handleStop} placement='inline' autoFocus />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className='flex-1 overflow-y-auto px-0 lg:px-10 xl:px-10 mt-10' id='messages'>
            <ChatBody messages={messages} previousMessages={previousMessages} isLoading={isLoading} onStop={handleStop} />
          </div>
          <Input onSend={handleSend} onStop={handleStop} placement='fixed' offsetBottom={FOOTER_H - 35} isLoading={isLoading} />
        </>
      )}

      <img 
        src="/plant3.png" 
        alt="" 
        className="absolute bottom-0 lg:-bottom-5 -right-10 opacity-20 -z-20 pointer-events-none transform -rotate-35 w-30 lg:w-40 xl:w-[250px]"
      />

      {/* Always-visible footer */}
      <div className='fixed xl:-bottom-3 lg:-bottom-3 bottom-0 left-0 w-full h-10 lg:h-15 xl:h-15 bg-[#fffaef] z-10'>
        <Footer />
      </div>
    </div>
  )
}

export default Background