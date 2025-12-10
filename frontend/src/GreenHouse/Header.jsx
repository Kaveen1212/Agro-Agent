function Header({ temperature = "21", location = "Cloud / Mandy", dateTime = "11/03/2025 | 1:23 pm" }) {
  return (
    <div className='flex items-center justify-between px-12 py-10 bg-[#DADACF]'>
      {/* Left: Temperature */}
      <div className='flex items-center'>
        <h1 className='text-8xl font-serif text-[#324E3A] font-normal tracking-tight'>
          {temperature}°<span className='text-7xl'>c</span>
        </h1>
      </div>

      {/* Center: Title */}
      <div className='flex-1 flex justify-center'>
        <h2 className='text-6xl font-serif text-[#6B7D6B] font-normal tracking-wide'>
          Green House
        </h2>
      </div>

      {/* Right: Location and DateTime */}
      <div className='flex flex-col items-end gap-1'>
        <p className='text-2xl font-serif text-[#324E3A]'>
          {location}
        </p>
        <p className='text-lg text-[#6B7D6B]'>
          {dateTime}
        </p>
      </div>
    </div>
  )
}

export default Header
