import { useState, useEffect } from 'react'
import Navbar from './Navbar' // adjust path if different
import Footer from './Footer' // adjust path if different
import ChatBody from './ChatBody'
import Input from './Input'
import Slidebar from './Slidebar'
import { db } from '../firebase'
import { collection, addDoc, updateDoc, deleteDoc, doc, query, where, getDocs, orderBy } from 'firebase/firestore'

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'

function Background({ user }) {
  const [messages, setMessages] = useState([])
  const [previousMessages, setPreviousMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [abortController, setAbortController] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [chatHistory, setChatHistory] = useState([])
  const [currentChatId, setCurrentChatId] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [isContinuousVoiceMode, setIsContinuousVoiceMode] = useState(false)

  // Load chat history from Firestore when user logs in
  useEffect(() => {
    if (!user) {
      // Clear chat history when user logs out
      console.log('No user, clearing chat history')
      setChatHistory([])
      setMessages([])
      setCurrentChatId(null)
      return
    }

    const loadChatHistory = async () => {
      setIsLoadingHistory(true)
      try {
        console.log('🔄 Loading chat history for user:', user.uid)
        console.log('🔄 User email:', user.email)
        const chatsRef = collection(db, 'chats')
        const q = query(
          chatsRef,
          where('userId', '==', user.uid),
          orderBy('timestamp', 'desc')
        )
        console.log('🔄 Executing Firestore query...')
        const querySnapshot = await getDocs(q)
        console.log('✅ Query completed. Documents found:', querySnapshot.docs.length)

        const chats = querySnapshot.docs.map(doc => {
          const data = doc.data()
          console.log('📄 Chat document:', doc.id, '- Title:', data.title)
          return {
            firestoreId: doc.id,
            ...data
          }
        })

        console.log('✅ Loaded chats:', chats.length)
        console.log('📊 Chat data:', chats)
        setChatHistory(chats)

        if (chats.length === 0) {
          console.warn('⚠️ No chats found in Firestore for this user')
        }
      } catch (error) {
        console.error('❌ Error loading chat history:', error)
        console.error('❌ Error code:', error.code)
        console.error('❌ Error message:', error.message)

        // If the error is due to missing index, try without orderBy
        if (error.code === 'failed-precondition' || error.message.includes('index')) {
          console.log('⚠️ Index missing, trying to load chats without ordering...')
          try {
            const chatsRef = collection(db, 'chats')
            const q = query(chatsRef, where('userId', '==', user.uid))
            const querySnapshot = await getDocs(q)
            const chats = querySnapshot.docs.map(doc => ({
              firestoreId: doc.id,
              ...doc.data()
            }))
            // Sort manually by timestamp
            chats.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            console.log('✅ Loaded chats without index:', chats.length)
            setChatHistory(chats)
          } catch (fallbackError) {
            console.error('❌ Fallback loading also failed:', fallbackError)
            alert('Failed to load chat history. Please check your Firestore setup and internet connection.')
          }
        } else if (error.code === 'permission-denied') {
          console.error('❌ PERMISSION DENIED: Check your Firestore security rules!')
          alert('Permission denied. Please check your Firestore security rules.')
        } else {
          alert('Failed to load chat history: ' + error.message)
        }
      } finally {
        setIsLoadingHistory(false)
        console.log('🏁 Finished loading chat history')
      }
    }

    loadChatHistory()
  }, [user])

  // Auto-save chat whenever messages change (with debouncing)
  useEffect(() => {
    if (messages.length > 0 && user) {
      // Debounce the save to avoid too frequent saves
      const timeoutId = setTimeout(() => {
        saveCurrentChat()
      }, 500) // Wait 500ms before saving

      return () => clearTimeout(timeoutId)
    }
  }, [messages, user])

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
    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)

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

  // Add voice messages directly without triggering an API call (used by voice flow)
  const handleVoiceMessages = (userText, aiText) => {
    const userMsg = {
      role: 'user',
      content: userText,
      timestamp: new Date(),
      image: null,
    }
    const aiMsg = {
      role: 'assistant',
      content: aiText,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg, aiMsg])
  }

  const handleNewChat = () => {
    // Save current chat if it has messages
    if (messages.length > 0) {
      saveCurrentChat()
    }
    setPreviousMessages(messages)
    setMessages([])
    setCurrentChatId(null)
  }

  const saveCurrentChat = async () => {
    if (messages.length === 0 || !user) {
      console.log('⚠️ Cannot save: No messages or no user')
      return
    }

    setIsSaving(true)
    console.log('💾 Starting save process...')

    // Generate title from first user message
    const firstUserMessage = messages.find(m => m.role === 'user')
    const title = firstUserMessage
      ? firstUserMessage.content.slice(0, 50) + (firstUserMessage.content.length > 50 ? '...' : '')
      : 'New Chat'

    console.log('📝 Chat title:', title)

    // Serialize messages (remove any non-serializable data like image objects)
    const serializedMessages = messages.map(msg => ({
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : msg.timestamp,
      // Only include image metadata, not blob URLs
      ...(msg.image && {
        image: {
          fileName: msg.image.fileName,
          fileSize: msg.image.fileSize,
          previewUrl: msg.image.uploadedData?.image_path
            ? `${API_BASE}${msg.image.uploadedData.image_path}`
            : null
        }
      })
    }))

    // Create chat ID if it doesn't exist
    const chatId = currentChatId || Date.now().toString()
    if (!currentChatId) {
      setCurrentChatId(chatId)
      console.log('🆕 Created new chat ID:', chatId)
    } else {
      console.log('📌 Using existing chat ID:', chatId)
    }

    const chatData = {
      id: chatId,
      title,
      messages: serializedMessages,
      timestamp: new Date().toISOString(),
      userId: user.uid,
      updatedAt: new Date().toISOString()
    }

    console.log('📦 Chat data prepared:', {
      id: chatData.id,
      title: chatData.title,
      messagesCount: serializedMessages.length,
      userId: chatData.userId
    })

    // Log all messages being saved (to verify both user and AI messages)
    console.log('💬 Messages being saved:')
    serializedMessages.forEach((msg, index) => {
      console.log(`  ${index + 1}. [${msg.role}] ${msg.content.substring(0, 50)}...`)
    })

    try {
      // Check if this chat already exists in Firestore
      const existingChat = chatHistory.find(chat => chat.id === chatId)

      if (existingChat && existingChat.firestoreId && existingChat.firestoreId !== 'pending') {
        // Update existing chat in Firestore
        console.log('🔄 Updating existing chat:', existingChat.firestoreId)
        const chatRef = doc(db, 'chats', existingChat.firestoreId)

        // Update Firestore in background
        updateDoc(chatRef, {
          title: chatData.title,
          messages: chatData.messages,
          updatedAt: chatData.updatedAt
        })
          .then(() => {
            console.log('✅ Chat updated successfully in Firestore')
          })
          .catch(err => {
            console.error('❌ Background update error:', err)
            console.error('❌ Error code:', err.code)
          })

        // Update local state immediately (optimistic update)
        setChatHistory(prev => {
          const updated = [...prev]
          const index = updated.findIndex(chat => chat.id === chatId)
          if (index >= 0) {
            updated[index] = { ...chatData, firestoreId: existingChat.firestoreId }
          }
          return updated.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        })

        setIsSaving(false)
      } else {
        // Create new chat in Firestore
        console.log('✨ Creating new chat in Firestore')
        console.log('👤 User ID:', user.uid)

        // Update local state immediately (optimistic update)
        const tempChatData = { ...chatData, firestoreId: 'pending' }
        setChatHistory(prev => {
          console.log('📊 Adding to chat history (optimistic)')
          return [tempChatData, ...prev]
        })

        // Save to Firestore
        const docRef = await addDoc(collection(db, 'chats'), chatData)
        console.log('✅ Chat saved successfully! Firestore ID:', docRef.id)
        console.log('✅ You can verify in Firebase Console → Firestore → chats collection')

        // Update with real Firestore ID
        setChatHistory(prev => {
          const updated = [...prev]
          const index = updated.findIndex(chat => chat.id === chatId)
          if (index >= 0) {
            updated[index] = { ...chatData, firestoreId: docRef.id }
            console.log('✅ Updated local state with real Firestore ID')
          }
          return updated
        })

        setIsSaving(false)
      }
    } catch (error) {
      console.error('❌ Error saving chat:', error)
      console.error('❌ Error code:', error.code)
      console.error('❌ Error message:', error.message)

      if (error.code === 'permission-denied') {
        console.error('❌ PERMISSION DENIED! Check Firestore security rules!')
        alert('Cannot save chat: Permission denied. Please check Firestore security rules.')
      } else if (error.code === 'not-found') {
        console.error('❌ Firestore database not found! Did you create it?')
        alert('Cannot save chat: Firestore database not found. Please create it in Firebase Console.')
      } else {
        console.error('❌ Unknown error:', error)
      }

      setIsSaving(false)
    }
  }

  const loadChat = (chatId) => {
    const chat = chatHistory.find(c => c.id === chatId)
    if (chat) {
      console.log('📂 Loading chat:', chatId)
      console.log('📊 Chat has', chat.messages.length, 'messages')
      console.log('💬 Messages being loaded:')
      chat.messages.forEach((msg, index) => {
        console.log(`  ${index + 1}. [${msg.role}] ${msg.content.substring(0, 50)}...`)
      })
      setMessages(chat.messages)
      setCurrentChatId(chatId)
      console.log('✅ Chat loaded successfully!')
    } else {
      console.warn('⚠️ Chat not found:', chatId)
    }
  }

  const deleteChat = async (chatId) => {
    try {
      // Find the chat to get its firestoreId
      const chatToDelete = chatHistory.find(chat => chat.id === chatId)

      if (chatToDelete && chatToDelete.firestoreId) {
        // Delete from Firestore
        await deleteDoc(doc(db, 'chats', chatToDelete.firestoreId))
      }

      // Update local state
      setChatHistory(prev => prev.filter(chat => chat.id !== chatId))

      if (currentChatId === chatId) {
        setMessages([])
        setCurrentChatId(null)
      }
    } catch (error) {
      console.error('Error deleting chat:', error)
    }
  }

  // Footer height used to offset the fixed input
  const FOOTER_H = 64

  return (
    <div className='fixed inset-0 flex bg-[#fffaef]'>

      {/* Slidebar */}
      <Slidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onNewChat={handleNewChat}
        user={user}
        chatHistory={chatHistory}
        onLoadChat={loadChat}
        onDeleteChat={deleteChat}
        currentChatId={currentChatId}
        isSaving={isSaving}
        isLoadingHistory={isLoadingHistory}
      />

      {/* Main content area that shifts when sidebar opens */}
      <div className={`flex flex-col flex-1 transition-all duration-300 ${sidebarOpen ? 'lg:ml-64 xl:ml-64' : 'ml-0'}`}>
        <Navbar onNewChat={handleNewChat} hideTitle={messages.length > 0} user={user} isSlidebarOpen={sidebarOpen} />

      {/* Admin button in the top-right */}
      {/* <button
        type="button"
        title="Admin"
        onClick={() => navigate('/admin')}
        className="absolute top-4 right-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 bg-[#6C7C59] text-white text-sm font-medium rounded-md shadow hover:opacity-90 focus:outline-none cursor-pointer"
      >
        Admin
      </button> */}

      {messages.length === 0 ? (
        <div className='flex-1 flex flex-col items-center justify-center px-4 relative'>
          {/* Existing content with higher z-index - input width preserved */}
          <div className='relative z-10 w-full flex flex-col items-center'>
            <h1 className='text-[#6C7C59] text-xl lg:text-4xl xl:text-5xl font-bold text-center playfair-display-500'>
              Welcome To The Agronomists Agent
            </h1>
            <div className='mt-5 w-full max-w-5xl lg:max-w-4xl xl:max-w-5xl'>
              <Input
                onSend={handleSend}
                onStop={handleStop}
                onVoiceMessages={handleVoiceMessages}
                placement='inline'
                autoFocus
                isContinuousVoiceMode={isContinuousVoiceMode}
                setIsContinuousVoiceMode={setIsContinuousVoiceMode}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className='flex-1 overflow-y-auto px-0 lg:px-10 xl:px-10 mt-10' id='messages'>
            <ChatBody
              messages={messages}
              previousMessages={previousMessages}
              isLoading={isLoading}
              onStop={handleStop}
              isContinuousVoiceMode={isContinuousVoiceMode}
            />
          </div>
          <Input
            onSend={handleSend}
            onStop={handleStop}
            onVoiceMessages={handleVoiceMessages}
            placement='fixed'
            offsetBottom={FOOTER_H - 35}
            isLoading={isLoading}
            isSlidebarOpen={sidebarOpen}
            isContinuousVoiceMode={isContinuousVoiceMode}
            setIsContinuousVoiceMode={setIsContinuousVoiceMode}
          />
        </>
      )}

      <img 
        src="/plant3.png" 
        alt="" 
        className="absolute bottom-0 lg:-bottom-5 -right-10 opacity-20 -z-20 pointer-events-none transform -rotate-35 w-30 lg:w-40 xl:w-[250px]"
      />

      {/* Always-visible footer that shifts with sidebar */}
      <div className={`fixed xl:-bottom-3 lg:-bottom-3 bottom-0 left-0 h-10 lg:h-15 xl:h-15 bg-[#fffaef] z-10 transition-all duration-300 ${
        sidebarOpen ? 'lg:left-64 xl:left-64 lg:w-[calc(100%-16rem)] xl:w-[calc(100%-16rem)] w-full' : 'left-0 w-full'
      }`}>
        <Footer />
      </div>
      </div>
    </div>
  )
}

export default Background