import React from 'react'

function Comunity() {
  return (
    <div
      className='w-full rounded-full shadow-md p-2.5 bg-cover bg-center bg-no-repeat opacity-70'
      style={{ backgroundImage: 'url(/Grass.png)' }}
    >
      <div className='flex items-center justify-between gap-6'>
        {/* Left: Title */}
        <div className='flex-1'>
          <h2 className='text-xl ml-5 font-serif text-[#e8e4d9] font-normal'>
            Join Our Comunity
          </h2>
        </div>

        {/* Right: Button with 45-degree arrow */}
        <button className='bg-[#5a6b5d] hover:bg-[#6a7b6d] rounded-full p-3 transition-colors duration-200'>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className='transform rotate-[-45deg]'
          >
            <path
              d="M5 12H19M19 12L12 5M19 12L12 19"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  )
}

export default Comunity
