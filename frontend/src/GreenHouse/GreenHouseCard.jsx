function GreenHouseCard({ name, image, altText = "Greenhouse plant" }) {
  // Get background image based on plant type
  const getBackgroundImage = () => {
    if (image) return `url(${image})`
    if (name.toLowerCase().includes('strawberry')) return `url(/strobery.png)`
    return 'linear-gradient(135deg, #2d5016 0%, #1a3a0f 100%)'
  }

  return (
    <div className='relative bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden h-[465px]'>
      {/* Background Image */}
      <div
        className='absolute inset-0 bg-cover bg-center'
        style={{
          backgroundImage: getBackgroundImage(),
        }}
      >
        {/* Dark overlay for better text visibility */}
        <div className='absolute inset-0  bg-opacity-40'></div>
      </div>

      {/* Content */}
      <div className='relative z-10 flex flex-col items-center justify-end h-full p-6 pb-8'>
        {/* Title */}
        <h2 className='text-4xl font-serif mb-1'>
          <span className='text-red-400 font-bold drop-shadow-lg'>{name.split(' ')[0]}</span>
          <br />
          <span className='text-white font-normal drop-shadow-lg'>{name.split(' ').slice(1).join(' ')}</span>
        </h2>
      </div>
    </div>
  )
}

export default GreenHouseCard
