import React from 'react'

function Card({ name, count, status, minRange, maxRange, chartData }) {
  const generateChartPath = () => {
    const width = 100
    const height = 60
    const points = chartData.length
    const xStep = width / (points - 1)
    const max = Math.max(...chartData)
    const min = Math.min(...chartData)
    const range = max - min || 1

    return chartData
      .map((value, index) => {
        const x = index * xStep
        const y = height - ((value - min) / range) * height
        return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
      })
      .join(' ')
  }

  const getStatusColor = () => {
    switch (status.toLowerCase()) {
      case 'normal':
        return 'bg-green-100 text-green-700'
      case 'high':
        return 'bg-red-100 text-red-700'
      case 'low':
        return 'bg-blue-100 text-blue-700'
      default:
        return 'bg-gray-100 text-gray-700'
    }
  }

  return (
    <div className='flex flex-col w-full max-w-2xl bg-white border-2 border-black rounded-3xl shadow-lg overflow-hidden'>
      {/* Chart Section */}
      <div className='relative w-full h-84 p-6 bg-gradient-to-br from-orange-50 to-white'>
        <svg className='w-full h-full' viewBox='0 0 100 60' preserveAspectRatio='none'>
          <defs>
            <linearGradient id='gradient' x1='0%' y1='0%' x2='0%' y2='100%'>
              <stop offset='0%' style={{ stopColor: '#fb923c', stopOpacity: 0.3 }} />
              <stop offset='100%' style={{ stopColor: '#fb923c', stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <path d={`${generateChartPath()} L 100 60 L 0 60 Z`} fill='url(#gradient)' />
          <path
            d={generateChartPath()}
            fill='none'
            stroke='#f97316'
            strokeWidth='0.8'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      </div>

      {/* Info Section */}
      <div className='flex items-center justify-between px-8 py-6 border-t border-gray-200'>
        <div className='flex flex-col'>
          <h3 className='text-xl text-gray-600 font-light mb-1'>{name}</h3>
          <p className='text-6xl font-bold text-black tracking-tight'>{count}</p>
        </div>

        <div className='h-50 w-px bg-gray-300 mx-6'></div>

        <div className='flex flex-col items-end gap-3'>
          <span className={`px-6 py-2 rounded-full text-lg font-medium ${getStatusColor()}`}>
            {status}
          </span>
          <p className='text-lg text-gray-400'>
            Range: <span className='text-gray-600'>{minRange} - {maxRange}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Card
