import React from 'react'

function Navbar({ onNewChat }) {
  const handleNewChat = () => {
    if (onNewChat) {
      onNewChat()
    }
  }
  return (
    <div className='relative w-full h-20 bg-red text-[#6C7C59] playfair-display-500 flex items-center px-5 lg:px-10 xl:px-20 z-20'>
      <img
        src="rise.png"
        alt="rise"
        className="w-[50px] md:w-[60px] h-auto cursor-pointer"
        onClick={handleNewChat}
        title="Start New Chat"
      /> 
      <h1 className="absolute left-1/2 -translate-x-1/2 font-semibold text-base lg:text-xl xl:text-xl transition-all duration-1000 ease-in-out">
        Agronomists Agent
      </h1>
    </div>
  )
}

export default Navbar