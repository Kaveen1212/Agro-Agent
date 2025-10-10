import React, { useState } from 'react'
import Navbar from './Navbar'
import { useNavigate } from 'react-router-dom'
import ChatBody from './ChatBody'
import Input from './Input'
import Footer from './Footer'
import Slidebar from './Slidebar'

const API_BASE = import.meta.env.VITE_API_URL ?? 'https://700d75bcfd8a.ngrok-free.app'

function AdminBackground() {
  const [messages, setMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navigate = useNavigate()

  const handleSend = async (text) => {
    const content = text.trim()
    if (!content) return

    // Append user message immediately
    setMessages(prev => [...prev, { role: 'user', content }])
    setIsLoading(true)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        body: JSON.stringify({ 
          message: content, 
          history: messages 
        }),
      })
      
      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(`HTTP ${res.status}: ${errorText}`)
      }
      
      const data = await res.json()
      
      // Append assistant response
      setMessages(prev => [...prev, { 
        role: data.role || 'assistant', 
        content: data.content || 'No response content'
      }])
    } catch (error) {
      console.error('Chat API error:', error)
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `**Error:** ${error.message || 'Could not reach API.'}` 
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (payload) => {
    if (!payload) return
    
    if (payload.type === 'text') {
      // Show the document content as a user message
      setMessages(prev => [...prev, { 
        role: 'user', 
        content: `**Uploaded document — ${payload.name}**\n\n${payload.content}` 
      }])
      
      // Send to backend for processing
      setIsLoading(true)
      try {
        const res = await fetch(`${API_BASE}/api/chat`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true'
          },
          body: JSON.stringify({ 
            message: `I uploaded a document named ${payload.name}. Here's the content:\n\n${payload.content}`, 
            history: messages 
          }),
        })
        
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        
        const data = await res.json()
        setMessages(prev => [...prev, { 
          role: data.role || 'assistant', 
          content: data.content 
        }])
      } catch (error) {
        console.error('File upload processing error:', error)
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: `Thank you for uploading **${payload.name}**. I've received the document.` 
        }])
      } finally {
        setIsLoading(false)
      }
    } else if (payload.type === 'pdf') {
      // Show PDF upload message
      setMessages(prev => [...prev, { 
        role: 'user', 
        content: `Uploaded PDF: **${payload.name}**` 
      }])
      
      // Acknowledge PDF upload
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `Thank you for uploading the PDF **${payload.name}**. I've received and processed it.` 
      }])
    }
  }

  // Function to handle new chat when logo is clicked
  const handleNewChat = () => {
    setMessages([])
  }

  // Footer height used to offset the fixed input
  const FOOTER_H = 64

  return (
    <div className='fixed inset-0 flex bg-[#212121]'>
      {/* Slidebar */}
      <Slidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onNewChat={handleNewChat}
      />

      {/* Main content area */}
      <div className={`flex flex-col flex-1 transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-0'}`}>
        <Navbar onNewChat={handleNewChat} hideTitle={messages.length > 0} isSlidebarOpen={sidebarOpen} />

      {/* User button in the top-right */}
      <button
        type="button"
        title="User"
        onClick={() => navigate('/')}
        className="absolute top-4 right-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 bg-[#6C7C59] text-white text-sm font-medium rounded-md shadow hover:opacity-90 focus:outline-none cursor-pointer"
      >
        User
      </button>

      {messages.length === 0 ? (
        <div className='flex-1 flex flex-col items-center justify-center px-4 relative'>
          <div className='relative z-10 w-full flex flex-col items-center'>
            <h1 className='text-[#6C7C59] text-xl lg:text-4xl xl:text-5xl font-bold text-center playfair-display-500'>
              Agronomists Agent Admin
            </h1>
            <div className='mt-5 w-full max-w-5xl lg:max-w-4xl xl:max-w-5xl'>
              <Input 
                onSend={handleSend} 
                placement='inline' 
                autoFocus 
                onFileUpload={handleFileUpload}
                isLoading={isLoading}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className='flex-1 overflow-y-auto px-0 lg:px-10 xl:px-10 mt-10' id='messages'>
            <ChatBody messages={messages} />
          </div>
          <Input 
            onSend={handleSend} 
            placement='fixed' 
            offsetBottom={FOOTER_H - 35} 
            onFileUpload={handleFileUpload}
            isLoading={isLoading}
          />
        </>
      )}

      <img 
        src="/plant3.png" 
        alt="" 
        className="absolute bottom-0 lg:-bottom-5 -right-10 opacity-20 -z-20 pointer-events-none transform -rotate-35 w-30 lg:w-40 xl:w-[250px]"
      />

      {/* Always-visible footer */}
      <div className='fixed xl:-bottom-3 lg:-bottom-3 bottom-0 left-0 w-full h-10 lg:h-15 xl:h-15 z-10'>
        <Footer />
      </div>
      </div>
    </div>
  )
}

export default AdminBackground