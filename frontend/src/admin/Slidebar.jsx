import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase'

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'

function Slidebar({ isOpen, onToggle, onNewChat, user }) {
  const navigate = useNavigate()
  const [documents, setDocuments] = useState([])
  const [documentCount, setDocumentCount] = useState(0)
  const [showUserMenu, setShowUserMenu] = useState(false)

  // Fetch documents when sidebar opens
  useEffect(() => {
    if (isOpen) {
      fetchDocuments()
    }
  }, [isOpen])

  const fetchDocuments = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        headers: {
          'ngrok-skip-browser-warning': 'true'
        }
      })
      if (res.ok) {
        const data = await res.json()
        setDocuments(data.documents || [])
        setDocumentCount(data.count || 0)
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error)
    }
  }

  const openDocument = (docPath) => {
    // Open PDF in new tab
    const fullUrl = `${API_BASE}${docPath}`
    window.open(fullUrl, '_blank')
  }

  const deleteDocument = async (docId, e) => {
    e.stopPropagation() // Prevent opening document when clicking delete

    if (!confirm('Are you sure you want to delete this document?')) {
      return
    }

    try {
      const res = await fetch(`${API_BASE}/api/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          'ngrok-skip-browser-warning': 'true'
        }
      })

      if (res.ok) {
        // Refresh the documents list
        fetchDocuments()
      } else {
        const error = await res.json()
        alert(`Failed to delete document: ${error.detail || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Failed to delete document:', error)
      alert('Failed to delete document. Please try again.')
    }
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

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const handleLogout = async () => {
    try {
      await signOut(auth)
      setShowUserMenu(false)
      navigate('/login')
    } catch (error) {
      console.error('Failed to logout:', error)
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
        <div className="flex flex-col h-full p-3">
          {/* Toggle button inside sidebar */}
          <button
            onClick={onToggle}
            className="mb-4 p-2 hover:bg-gray-700 rounded-md transition-colors self-start"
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
            className="flex items-center gap-3 px-3 py-2.5 mb-4 text-sm text-gray-200 hover:bg-gray-700 rounded-md transition-colors w-full"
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

          {/* Documents Section */}
          <div className="flex-1 overflow-y-auto">
            <div className="mb-2">
              <h3 className="text-xs text-gray-500 uppercase mb-2 px-3 flex items-center justify-between">
                <span>Documents</span>
                {documentCount > 0 && (
                  <span className="bg-gray-600 text-xs px-2 py-0.5 rounded-full">
                    {documentCount}
                  </span>
                )}
              </h3>
            </div>

            {/* Document List - Always Visible */}
            <div className="space-y-1 overflow-y-auto">
              {documents.length === 0 ? (
                <p className="text-xs text-gray-500 px-3 py-2">No documents uploaded yet</p>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="relative group"
                  >
                    <button
                      onClick={() => openDocument(doc.path)}
                      className="w-full text-left px-3 py-2 text-xs text-gray-400 hover:bg-gray-700 rounded-md transition-colors"
                      title={`${doc.filename}\nUploaded: ${formatDate(doc.upload_date)}\nSize: ${formatFileSize(doc.size)}`}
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
                            d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                          />
                        </svg>
                        <div className="flex-1 min-w-0 pr-6">
                          <p className="truncate group-hover:text-gray-200">{doc.filename}</p>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            {formatDate(doc.upload_date)}
                          </p>
                        </div>
                      </div>
                    </button>
                    {/* Delete button */}
                    <button
                      onClick={(e) => deleteDocument(doc.id, e)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-900/20 rounded opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete document"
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

          {/* Bottom Section - User Info and Login/Logout */}
          <div className="mt-auto pt-4 border-t border-gray-700 space-y-2 relative">
            {user ? (
              <>
                <div className="flex items-center gap-3 px-3 py-2 text-sm text-gray-300 rounded-md bg-gray-800/50">
                  <div className="w-8 h-8 rounded-full bg-[#6C7C59] flex items-center justify-center text-white font-semibold flex-shrink-0">
                    {user.email ? user.email.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate text-gray-200">
                      {user.displayName || 'User'}
                    </p>
                    <p className="text-[10px] text-gray-500 truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowUserMenu((v) => !v)}
                    className="ml-2 p-1.5 text-gray-500 hover:text-gray-300 hover:bg-gray-700 rounded transition-all"
                    title="User menu"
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
                        d="M6 9l6 6 6-6"
                      />
                    </svg>
                  </button>
                </div>
                {showUserMenu && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#1f1f1f] border border-gray-700 rounded-md shadow-lg overflow-hidden z-50">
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
          className="fixed left-4 top-4 z-40 p-2 bg-transparent hover:bg-gray-700 rounded-md transition-colors"
          title="Open sidebar"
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
      )}
    </>
  )
}

export default Slidebar