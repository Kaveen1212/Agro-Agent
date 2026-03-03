import React, { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function ChatBody({ messages = [], previousMessages = [], isLoading = false }) {
  const endRef = useRef(null)
  const containerRef = useRef(null)
  const [showPrev, setShowPrev] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (endRef.current && containerRef.current) {
        const container = containerRef.current
        const containerHeight = container.clientHeight
        const scrollHeight = container.scrollHeight
        if (scrollHeight > containerHeight) {
          container.scrollTop = scrollHeight - containerHeight
        }
      }
    }, 100)
    return () => clearTimeout(timer)
  }, [messages.length, isLoading])

  useEffect(() => {
    setShowPrev(false)
  }, [previousMessages.length])

  const onScroll = (e) => {
    if (e.currentTarget.scrollTop <= 0 && previousMessages.length) {
      setShowPrev(true)
    }
  }

  const markdownComponents = {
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
  }

  const TypewriterText = ({ text, speed = 2 }) => {
    const [displayedText, setDisplayedText] = useState('')
    const [currentIndex, setCurrentIndex] = useState(0)

    useEffect(() => {
      setDisplayedText('')
      setCurrentIndex(0)
    }, [text])

    useEffect(() => {
      if (currentIndex < text.length) {
        const timeout = setTimeout(() => {
          setDisplayedText((prev) => prev + text[currentIndex])
          setCurrentIndex((prev) => prev + 1)
        }, speed)
        return () => clearTimeout(timeout)
      }
    }, [currentIndex, text, speed])

    useEffect(() => {
      if (displayedText && containerRef.current) {
        const timer = setTimeout(() => {
          const container = containerRef.current
          const containerHeight = container.clientHeight
          const scrollHeight = container.scrollHeight
          if (scrollHeight > containerHeight) {
            container.scrollTop = scrollHeight - containerHeight
          }
        }, 200)
        return () => clearTimeout(timer)
      }
    }, [displayedText])

    return (
      <div className="playfair">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
          {displayedText}
        </ReactMarkdown>
        {currentIndex < text.length && <span className="animate-pulse">|</span>}
      </div>
    )
  }

  const LoadingMessage = () => {
    if (!isLoading) return null
    return (
      <div className="flex justify-start mb-4">
        <div className="bg-gray-200 text-gray-800 rounded-lg px-10 py-2 flex items-center space-x-3 max-w-[80%]">
          <div className="flex items-center">
            <div className="flex space-x-1 mr-3">
              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
            <span className="text-sm text-gray-700">thinking...</span>
          </div>
        </div>
      </div>
    )
  }

  const Bubble = ({ m, isLatest = false }) => {
    const isUser = m.role === 'user'
    return (
      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
        <div className={`max-w-[80%] rounded-lg px-6 py-3 ${isUser ? 'bg-[#DADD98] text-gray-800 rounded-br-none' : 'bg-[#49796B] text-white rounded-bl-none'}`}>
          {/* Display image for user messages if available */}
          {isUser && m.image && (
            <div className="mb-3">
              <div className="relative inline-block max-w-full rounded-lg overflow-hidden shadow-lg bg-white">
                <img
                  src={m.image.previewUrl}
                  alt="Uploaded plant image"
                  className="w-full h-auto rounded-lg max-h-64 object-contain"
                  onError={(e) => {
                    console.error('Image failed to load:', m.image.previewUrl)
                    e.target.style.display = 'none'
                  }}
                />
                {/* Image filename display */}
                {m.image.fileName && (
                  <div className="absolute bottom-2 left-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                    {m.image.fileName}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Message content */}
          <div className="playfair">
            {m.role === 'assistant' && isLatest && isLoading ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {m.content || ''}
              </ReactMarkdown>
            ) : m.role === 'assistant' && isLatest ? (
              <TypewriterText text={m.content || ''} />
            ) : (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {m.content || ''}
              </ReactMarkdown>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto px-0 scrollbar-hide playfair" id="messages" onScroll={onScroll} style={{ paddingBottom: '20px', height: 'calc(100vh - 200px)', maxHeight: 'calc(100vh - 200px)', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
      <div className="mx-auto w-full max-w-6xl lg:max-w-4xl xl:lg:max-w-5xl space-y-4 py-4 px-4">
        {showPrev && previousMessages.map((m, i) => <Bubble key={`prev-${i}`} m={m} />)}
        {messages.map((m, i) => (
          <Bubble key={m.id ?? i} m={m} isLatest={i === messages.length - 1 && m.role === 'assistant'} />
        ))}
        <LoadingMessage />
        <div ref={endRef} className="h-4" />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400&display=swap');
        #messages::-webkit-scrollbar { display: none; }
        .playfair { font-family: 'Playfair Display', serif; }
      `}</style>
    </div>
  )
}

export default ChatBody