import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase'

function Slidebar({ isOpen, onToggle, onNewChat, user, chatHistory = [], onLoadChat, onDeleteChat, currentChatId, isSaving = false, isLoadingHistory = false }) {
  const navigate = useNavigate()
  const [showUserMenu, setShowUserMenu] = useState(false)

  const handleDeleteChat = (chatId, e) => {
    e.stopPropagation() // Prevent opening chat when clicking delete

    if (!confirm('Are you sure you want to delete this conversation?')) {
      return
    }

    onDeleteChat(chatId)
  }

  const formatDate = (isoString) => {
    const date = new Date(isoString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }

  return (
    <>
      {/* Sidebar */}
      <div
        className={`fixed left-0 top-0 h-full bg-[#171717] border-r border-gray-700 transition-all duration-300 ease-in-out z-40 ${
          isOpen ? 'w-64' : 'w-0'
        } overflow-hidden`}
      >
        <div className="flex flex-col h-full px-5 lg:px-4 xl:px-5 py-3">
          {/* Toggle button inside sidebar */}
          <button
            onClick={onToggle}
            className="mb-4 px-0 hover:bg-gray-700 rounded-md transition-colors self-start"
            title="Close sidebar"
          >
            <svg
              className="w-6 h-6 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>

          {/* New Chat Button */}
          <button
            onClick={onNewChat}
            className="flex items-center gap-3 px-0 py-2.5 mb-4 text-sm text-gray-200 hover:bg-gray-700 rounded-md transition-colors w-full"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            <span>New chat</span>
          </button>

          {/* Divider */}
          <div className="border-t border-gray-700 mb-4"></div>

          {/* Chat History Section */}
          <div className="flex-1 overflow-y-auto">
            <div className="mb-2">
              <h3 className="text-xs text-gray-500 uppercase mb-2 px-0 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  Chats
                  {isSaving && (
                    <span className="text-[10px] text-blue-400 flex items-center gap-1">
                      <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Saving...
                    </span>
                  )}
                </span>
                {chatHistory.length > 0 && (
                  <span className="bg-gray-600 text-xs px-2 py-0.5 rounded-full">
                    {chatHistory.length}
                  </span>
                )}
              </h3>
            </div>

            {/* Chat List */}
            <div className="space-y-1 overflow-y-auto">
              {isLoadingHistory ? (
                <div className="flex items-center justify-center py-4">
                  <svg className="animate-spin h-6 w-6 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
              ) : chatHistory.length === 0 ? (
                <p className="text-xs text-gray-500 px-0 py-2">No chats yet</p>
              ) : (
                chatHistory.map((chat, index) => (
                  <div
                    key={`${chat.id}-${index}`}
                    className="relative group"
                  >
                    <button
                      onClick={() => onLoadChat(chat.id)}
                      className={`w-full text-left px-2 py-2 text-xs rounded-md transition-colors ${
                        currentChatId === chat.id
                          ? 'bg-gray-700 text-gray-200'
                          : 'text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                      }`}
                      title={chat.title}
                    >
                      <div className="flex items-start gap-2">
                        <svg
                          className="w-4 h-4 mt-0.5 flex-shrink-0"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                          />
                        </svg>
                        <div className="flex-1 min-w-0 pr-6">
                          <p className="truncate">{chat.title}</p>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            {formatDate(chat.timestamp)}
                          </p>
                        </div>
                      </div>
                    </button>
                    {/* Delete button */}
                    <button
                      onClick={(e) => handleDeleteChat(chat.id, e)}
                      className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-900/20 rounded opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete conversation"
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Bottom Section - User Info with Dropdown */}
          <div className="mt-auto pt-4 border-t border-gray-700 relative">
            {user ? (
              <>
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-3 px-3 py-2 text-sm text-gray-300 rounded-md bg-gray-800/50 hover:bg-gray-700 transition-colors w-full"
                >
                  <div className="w-8 h-8 rounded-full bg-[#6C7C59] flex items-center justify-center text-white font-semibold flex-shrink-0">
                    {user.email ? user.email.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-xs font-medium truncate text-gray-200 text-left">
                      {user.displayName || 'User'}
                    </p>
                    <p className="text-[10px] text-gray-500 truncate text-left">
                      {user.email}
                    </p>
                  </div>
                  <svg
                    className={`w-4 h-4 transition-transform ${showUserMenu ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 15l7-7 7 7"
                    />
                  </svg>
                </button>

                {/* Dropdown Menu */}
                {showUserMenu && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#1f1f1f] border border-gray-700 rounded-md shadow-lg overflow-hidden">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors w-full"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                        />
                      </svg>
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button
                onClick={() => navigate('/login')}
                className="flex items-center gap-3 px-3 py-2 text-sm text-gray-300 hover:bg-gray-700 rounded-md transition-colors w-full"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
                <span>Login</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Toggle button when sidebar is closed */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="fixed left-3 top-3 z-40 p-2 bg-transparent hover:bg-[#6C7C59]/10 rounded-md transition-colors"
          title="Open sidebar"
        >
          <svg
            className="w-6 h-6 text-[#171717]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>
      )}
    </>
  )
}

export default Slidebar