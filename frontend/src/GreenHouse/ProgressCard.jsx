function ProgressCard({
  status = "Normal",
  percentage = 90,
  metrics = [
    { name: "Temperature", status: "Normal" },
    { name: "Soil Moisture", status: "Warning" },
    { name: "Humidity", status: "Normal" },
    { name: "Light Intensity", status: "Normal" }
  ]
}) {
  const getCircleColor = () => {
    if (percentage >= 80) return '#10b981'
    if (percentage >= 50) return '#f59e0b'
    return '#ef4444'
  }

  const getMetricStatusColor = (status) => {
    switch (status.toLowerCase()) {
      case 'normal':
        return 'text-green-400'
      case 'warning':
        return 'text-yellow-400'
      case 'critical':
        return 'text-red-400'
      default:
        return 'text-gray-400'
    }
  }

  return (
    <div className='relative border border-green-400 rounded-2xl shadow-sm overflow-hidden h-[250px]'>
      {/* Background Image */}
      <div
        className='absolute inset-0 bg-cover bg-center'
        style={{
          backgroundImage: 'url("/greenball.png")',
        }}
      >
        {/* Dark overlay for better text visibility */}
        <div className='absolute inset-0'></div>
      </div>

      {/* Content */}
      <div className='relative z-10 flex flex-col h-full p-6'>
        {/* Top Section: Status and Percentage */}
        <div className='flex items-start justify-between mb-4'>
          <h2 className='text-4xl font-serif text-white drop-shadow-lg'>
            {status}
          </h2>
          <span className='text-5xl font-bold text-green-400 drop-shadow-lg'>
            {percentage}%
          </span>
        </div>

        {/* Divider Line */}
        <div className='w-full h-0.5 bg-white bg-opacity-40 mb-4'></div>

        {/* Bottom Section: Metrics List */}
        <div className='space-y-2 flex-1'>
          {metrics.map((metric, index) => (
            <div key={index} className='flex items-center justify-between'>
              <span className='text-white text-lg font-light drop-shadow-md'>{metric.name}</span>
              <span className={`text-lg font-semibold drop-shadow-md ${getMetricStatusColor(metric.status)}`}>
                {metric.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ProgressCard
