import { useState } from 'react'

function ReportGeneration() {
  const [reportType, setReportType] = useState('Weekly')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  const reportTypes = ['Daily', 'Weekly', 'Monthly', 'Yearly']

  const handleGenerate = () => {
    console.log(`Generating ${reportType} report...`)
    // Add your report generation logic here
  }

  return (
    <div className='w-full bg-[#455748] rounded-full shadow-md p-2'>
      <div className='flex items-center justify-between gap-6'>
        {/* Left: Title */}
        <div className='flex-1'>
          <h2 className='text-xl ml-5 font-serif text-[#e8e4d9] font-normal'>
            Report Generation
          </h2>
        </div>

        {/* Center: Dropdown */}
        <div className='relative'>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className='flex items-center gap-4 bg-[#5a6d5a] text-[#e8e4d9] px-5 py-3 rounded-2xl text-xl font-normal hover:bg-[#6a7d6a] transition-colors min-w-[180px] justify-between'
          >
            <span>{reportType}</span>
            <svg
              className={`w-5 h-5 transition-transform ${isDropdownOpen ? '' : 'rotate-180'}`}
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M19 9l-7 7-7-7' />
            </svg>
          </button>

          {/* Drop-up Menu */}
          {isDropdownOpen && (
            <div className='absolute bottom-full mb-2 w-full bg-[#5a6d5a] rounded-xl shadow-lg overflow-hidden z-10'>
              {reportTypes.map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    setReportType(type)
                    setIsDropdownOpen(false)
                  }}
                  className={`w-full text-left px-5 py-2 text-lg text-[#e8e4d9] hover:bg-[#6a7d6a] transition-colors ${
                    type === reportType ? 'bg-[#6a7d6a]' : ''
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Generate Button */}
        <button
          onClick={handleGenerate}
          className='bg-[#2b352b] mr-5 text-[#e8e4d9] px-5 py-3 rounded-full text-xl font-normal hover:bg-[#2a3d2a] transition-colors shadow-sm cursor-p'
        >
          Generate
        </button>
      </div>
    </div>
  )
}

export default ReportGeneration
