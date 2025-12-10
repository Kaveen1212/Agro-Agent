import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase'

function Slidebar({ isOpen, onToggle, onSelectGreenhouse, user, greenhouses = [], selectedGreenhouse }) {
  const navigate = useNavigate()
  const [showUserMenu, setShowUserMenu] = useState(false)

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
        className={`fixed left-0 top-0 h-full bg-[#455748] transition-all duration-300 ease-in-out z-40 ${
          isOpen ? 'w-[280px]' : 'w-0'
        } overflow-hidden`}
      >
        <div className="flex flex-col h-full py-6">
          {/* Header with Menu Button */}
          <div className="px-6 mb-8 flex items-center justify-between">
            <h2 className="text-2xl font-serif text-[#e8e4d9] font-semibold">
              Green Houses
            </h2>
            <button
              onClick={onToggle}
              className="p-1.5 hover:bg-[#3a4d3a] rounded-md transition-colors"
              title="Close sidebar"
            >
              <svg
                className="w-6 h-6 text-[#e8e4d9]"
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
          </div>

          {/* Greenhouse List */}
          <div className="flex-1 overflow-y-auto px-3">
            <div className="space-y-3">
              {greenhouses.map((greenhouse, index) => (
                <button
                  key={index}
                  onClick={() => onSelectGreenhouse && onSelectGreenhouse(greenhouse)}
                  className={`w-full text-left px-4 py-3.5 text-base rounded-xl transition-all ${
                    selectedGreenhouse === greenhouse.name
                      ? 'bg-[#3a4d3a] text-[#e8e4d9] font-medium shadow-md'
                      : 'text-[#e8e4d9] hover:bg-[#3a4d3a]/60'
                  }`}
                >
                  {greenhouse.name}
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Section - User Info */}
          <div className="mt-auto pt-4 px-6 border-t border-[#3a4d3a] relative">
            {user ? (
              <>
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-3 px-4 py-3 text-sm text-[#e8e4d9] rounded-xl bg-[#3a4d3a]/50 hover:bg-[#3a4d3a] transition-colors w-full"
                >
                  <div className="w-9 h-9 rounded-full bg-[#2a3d2a] flex items-center justify-center text-white font-semibold flex-shrink-0">
                    {user.email ? user.email.charAt(0).toUpperCase() : 'K'}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-medium truncate text-[#e8e4d9]">
                      {user.displayName || 'Kaveen deshapeiya'}
                    </p>
                    <p className="text-xs text-[#c8c4b9] truncate">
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
                  <div className="absolute bottom-full left-0 right-0 mx-6 mb-2 bg-[#4a5d4a] border border-[#3a4d3a] rounded-md shadow-lg overflow-hidden">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#e8e4d9] hover:bg-[#3a4d3a] transition-colors w-full"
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
                className="flex items-center gap-3 px-3 py-2 text-sm text-[#e8e4d9] hover:bg-[#4a5d4a] rounded-md transition-colors w-full"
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
          className="fixed left-3 top-3 z-40 p-2 bg-[#455748] hover:bg-[#3a4d3a] rounded-md transition-colors shadow-lg"
          title="Open sidebar"
        >
          <svg
            className="w-6 h-6 text-[#e8e4d9]"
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