import React, { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function ChatBody({ messages = [], previousMessages = [], isLoading = false }) {
  const endRef = useRef(null)
  const containerRef = useRef(null)
  const [showPrev, setShowPrev] = useState(false)

  // Auto-scroll to latest message but keep it in viewport
  useEffect(() => {
    const timer = setTimeout(() => {
      if (endRef.current && containerRef.current) {
        const container = containerRef.current
        const containerHeight = container.clientHeight
        const scrollHeight = container.scrollHeight
        
        // Only scroll if content exceeds container height
        if (scrollHeight > containerHeight) {
          container.scrollTop = scrollHeight - containerHeight
        }
      }
    }, 100)
    
    return () => clearTimeout(timer)
  }, [messages.length, isLoading])

  // When a new chat starts (previousMessages changes), hide the old convo again
  useEffect(() => {
    setShowPrev(false)
  }, [previousMessages.length])

  const onScroll = (e) => {
    if (e.currentTarget.scrollTop <= 0 && previousMessages.length) {
      setShowPrev(true) // reveal only when scrolled to the very top
    }
  }

  // Enhanced Typewriter component with Markdown support
  const TypewriterText = ({ text, speed = 2 }) => {
      const [displayedText, setDisplayedText] = useState('')
      const [currentIndex, setCurrentIndex] = useState(0)
  
      useEffect(() => {
        if (currentIndex < text.length) {
          const timeout = setTimeout(() => {
            setDisplayedText(prev => prev + text[currentIndex])
            setCurrentIndex(prev => prev + 1)
          }, speed)
          
          return () => clearTimeout(timeout)
        }
      }, [currentIndex, text, speed])
  
      useEffect(() => {
        // Reset when text changes
        setDisplayedText('')
        setCurrentIndex(0)
      }, [text])
  
      // Gentle auto-scroll during typing - keep in viewport
      useEffect(() => {
        if (displayedText && containerRef.current) {
          const timer = setTimeout(() => {
            const container = containerRef.current
            const containerHeight = container.clientHeight
            const scrollHeight = container.scrollHeight
            
            // Only scroll if needed and keep at bottom of viewport
            if (scrollHeight > containerHeight) {
              container.scrollTop = scrollHeight - containerHeight
            }
          }, 200) // Slower scroll for better UX
          
          return () => clearTimeout(timer)
        }
      }, [displayedText])
  
      return (
        <div className="playfair"> {/* ensure typewriter uses Playfair */}
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p({ children, ...props }) {
                return <p className="mb-2 last:mb-0" {...props}>{children}</p>
              },
              ul({ children, ...props }) {
                return <ul className="list-disc pl-5 space-y-1" {...props}>{children}</ul>
              },
              ol({ children, ...props }) {
                return <ol className="list-decimal pl-5 space-y-1" {...props}>{children}</ol>
              },
              a({ children, ...props }) {
                return <a className="underline" target="_blank" rel="noreferrer noopener" {...props}>{children}</a>
              },
              pre({ children, ...props }) {
                return <pre className="mt-1 mb-2 p-3 rounded bg-black/30 overflow-auto" {...props}>{children}</pre>
              },
              code({ inline, children, ...props }) {
                return inline
                  ? <code className="px-1 py-0.5 rounded bg-black/20" {...props}>{children}</code>
                  : <code {...props}>{children}</code>
              },
            }}
          >
            {displayedText}
          </ReactMarkdown>
          {currentIndex < text.length && (
            <span className="animate-pulse">|</span>
          )}
        </div>
      )
    }
// ...existing code...

  // Loading Message Component
  const LoadingMessage = () => {
    if (!isLoading) return null

    return (
      <div className="flex justify-start mb-4">
        <div className="bg-gray-200 text-gray-800 rounded-lg px-4 py-2">
          <div className="flex space-x-1">
            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
          </div>
        </div>
      </div>
    )
  }

  // Message Bubble Component
  const Bubble = ({ m, isLatest = false }) => {
    const isUser = m.role === 'user'
    
    return (
      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
        <div className={`max-w-[80%] rounded-lg px-6 py-3 ${
          isUser 
            ? 'bg-[#DADD98] text-gray-800 rounded-br-none' 
            : 'bg-[#49796B] text-white rounded-bl-none'
        }`}
        >
          {isLatest && m.role === 'assistant' ? (
            <TypewriterText text={m.content} />
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {m.content}
            </ReactMarkdown>
          )}
        </div>
      </div>
    )
  }

  return (
    <div 
      ref={containerRef}
      className='flex-1 overflow-y-auto px-4 scrollbar-hide playfair'  // apply Playfair to the whole container
      id='messages' 
      onScroll={onScroll} 
      style={{ 
        paddingBottom: '20px',
        height: 'calc(100vh - 200px)', // Adjust based on navbar + input height
        maxHeight: 'calc(100vh - 200px)',
        // Hide scrollbar while keeping functionality
        scrollbarWidth: 'none', // Firefox
        msOverflowStyle: 'none', // IE/Edge
      }}
    >
      <div className='mx-auto w-full max-w-6xl lg:max-w-4xl xl:lg:max-w-5xl space-y-4 py-4'>
        {/* Previous conversation lives at the top, hidden until scrolled to top */}
        {showPrev && previousMessages.map((m, i) => <Bubble key={`prev-${i}`} m={m} />)}

        {/* Current conversation */}
        {messages.map((m, i) => (
          <Bubble 
            key={i} 
            m={m} 
            isLatest={i === messages.length - 1 && m.role === 'assistant'}
          />
        ))}

        {/* Loading animation */}
        <LoadingMessage />

        {/* Spacer to ensure last message is visible */}
        <div ref={endRef} className="h-4" />
      </div>

      {/* CSS to hide webkit scrollbar and load Playfair Display */}
      <style jsx>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400&display=swap');

        #messages::-webkit-scrollbar {
          display: none;
        }

        /* apply Playfair Display to elements with .playfair */
        .playfair {
          font-family: 'Playfair Display', serif;
        }
      `}</style>
    </div>
  )
}

export default ChatBody
