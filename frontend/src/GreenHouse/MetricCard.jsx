import React from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

function MetricCard({ name, count, units, status, minRange, maxRange, chartData, color = 'orange' }) {

  const getColorScheme = () => {
    const colors = {
      orange: {
        primary: '#f97316',
        gradient: 'rgba(251, 146, 60, 0.3)',
        gradientEnd: 'rgba(251, 146, 60, 0.0)',
        iconBg: 'bg-orange-500',
        icon: '🌡️'
      },
      blue: {
        primary: '#2563eb',
        gradient: 'rgba(59, 130, 246, 0.3)',
        gradientEnd: 'rgba(59, 130, 246, 0.0)',
        iconBg: 'bg-blue-500',
        icon: '💧'
      },
      green: {
        primary: '#059669',
        gradient: 'rgba(16, 185, 129, 0.3)',
        gradientEnd: 'rgba(16, 185, 129, 0.0)',
        iconBg: 'bg-green-500',
        icon: '🌱'
      },
      yellow: {
        primary: '#d97706',
        gradient: 'rgba(245, 158, 11, 0.3)',
        gradientEnd: 'rgba(245, 158, 11, 0.0)',
        iconBg: 'bg-yellow-500',
        icon: '💡'
      }
    }
    return colors[color] || colors.orange
  }

  const colorScheme = getColorScheme()

  // Chart.js data configuration
  const chartDataConfig = {
    labels: chartData.map((_, index) => ''),
    datasets: [
      {
        label: name,
        data: chartData,
        fill: true,
        backgroundColor: (context) => {
          const ctx = context.chart.ctx
          const gradient = ctx.createLinearGradient(0, 0, 0, 200)
          gradient.addColorStop(0, colorScheme.gradient)
          gradient.addColorStop(1, colorScheme.gradientEnd)
          return gradient
        },
        borderColor: colorScheme.primary,
        borderWidth: 3,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: colorScheme.primary,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 3,
      }
    ]
  }

  // Chart.js options configuration
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        enabled: true,
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 10,
        cornerRadius: 8,
        titleFont: {
          size: 54,
          weight: 'bold'
        },
        bodyFont: {
          size: 13
        },
        displayColors: false,
        
      }
    },
    scales: {
      x: {
        display: false,
        grid: {
          display: false
        }
      },
      y: {
        display: false,
        grid: {
          display: false
        },
        beginAtZero: false
      }
    },
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false
    },
    animation: {
      duration: 1000,
      easing: 'easeInOutQuart'
    }
  }

  const getStatusColor = () => {
    switch (status.toLowerCase()) {
      case 'normal':
        return 'bg-green-100 text-green-700'
      case 'high':
        return 'bg-red-100 text-red-700'
      case 'low':
        return 'bg-blue-100 text-blue-700'
      case 'warning':
        return 'bg-yellow-100 text-yellow-700'
      default:
        return 'bg-gray-100 text-gray-700'
    }
  }

  return (
    <div className='flex flex-col bg-white/20 backdrop-blur-2xl border border-white/30 rounded-3xl shadow-2xl overflow-hidden relative before:absolute before:inset-0 before:bg-gradient-to-br before:from-white/40 before:to-transparent before:pointer-events-none'>
      {/* Liquid glass overlay with shimmer */}
      <div className='absolute inset-0 bg-gradient-to-br from-green-400/8 via-emerald-300/4 to-teal-400/8 pointer-events-none'></div>

      {/* Glass reflection effect */}
      <div className='absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent pointer-events-none'></div>

      {/* Chart Section */}
      <div className='relative p-6 bg-gradient-to-br from-white/30 to-green-50/15 backdrop-blur-lg h-60'>
        {/* Icon Badge */}
        <div className={`absolute top-4 right-4 ${colorScheme.iconBg} w-10 h-10 rounded-xl flex items-center justify-center text-white text-xl shadow-lg z-10`}>
          {colorScheme.icon}
        </div>

        {/* Beautiful Chart.js Line Chart */}
        <div className='w-full h-full'>
          <Line data={chartDataConfig} options={chartOptions} />
        </div>
      </div>

      {/* Info Section */}
      <div className='relative flex items-center justify-between px-6 py-5 border-t border-white/20 bg-white/30 backdrop-blur-xl'>
        <div className='flex flex-col'>
          <h3 className='text-lg text-gray-600 font-normal mb-1'>{name}</h3>
          <p className='text-4xl font-bold text-black'>
            {count} <span className='text-2xl text-gray-500'>{units}</span>
          </p>
        </div>

        <div className='h-10 w-px bg-gray-300 mx-4'></div>

        <div className='flex flex-col items-end gap-2'>
          <span className={`px-4 py-1 rounded-full text-sm font-medium ${getStatusColor()}`}>
            {status}
          </span>
          <p className='text-sm text-gray-400'>
            Range: <span className='text-gray-600'>{minRange} -{maxRange} {units}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

export default MetricCard
