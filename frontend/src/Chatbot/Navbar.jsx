import { Link, useNavigate } from 'react-router-dom'

function Navbar({ onNewChat, user, isSlidebarOpen }) {
  const navigate = useNavigate();
  const handleNewChat = () => {
    if (onNewChat) {
      onNewChat()
    }
  }
  return (
    <div className={`relative w-full h-15 bg-red text-[#6C7C59] playfair-display-500 flex items-center z-20 transition-all duration-300 ${
      isSlidebarOpen
        ? 'px-5 lg:px-8 xl:px-10'
        : 'px-5 lg:px-15 xl:px-15'
    }`}>
      <img
        src="rise.png"
        alt="rise"
        className="w-[40px] xl:w-[50px] h-auto cursor-pointer hidden lg:block xl:block transition-all duration-300"
        onClick={handleNewChat}
        title="Start New Chat"
      />
      <h1 className="absolute left-1/2 -translate-x-1/2 font-semibold text-base lg:text-xl xl:text-xl transition-all duration-300 ease-in-out">
        Agronomists Agent
      </h1>

      {/* Right Navigation - Fixed position */}
          <div className="absolute right-5 flex items-center md:gap-6">
            {user ? (
              <select 
  name="admin" 
  id="admin" 
  className=' text-black  ' 
  defaultValue="select"
  onChange={(e) => {
    if (e.target.value === 'admin') {
      navigate('/admin');
    } else if (e.target.value === 'user') {
      navigate('/greenhouse');
    }
    // Reset the select to default after navigation
    e.target.value = 'select';
  }} 
>
  <option value="select" className="bg-[#2d2d30] text-white">Select Dashboard</option>
  <option value="admin" className="bg-[#2d2d30] text-white hover:bg-[#3d3d40]">Admin</option>
  <option value="user" className="bg-[#2d2d30] text-white hover:bg-[#3d3d40]">Green House</option>
</select>
            ) : (
              <Link to="/login" className="text-[#fffaef] hover:text-gray-900 transition-colors bg-[#6C7C59] px-6 py-2 rounded-full shadow-md hover:opacity-90 focus:outline-none cursor-pointer">
                Login
              </Link>
            )}
          </div>
    </div>
  )
}

export default Navbar