import { useState } from 'react'
import Slidebar from './Slidebar'
import Header from './Header'
import MetricCard from './MetricCard'
import GreenHouseCard from './GreenHouseCard'
import ProgressCard from './ProgressCard'
import ReportGeneration from './ReportGeneration'
import Comunity from './Comunity'

const greenhouses = [
  {
    name: "Strawberry Green House",
    image: "/strobery.png",
    data: {
      temperature: { count: 26.9, status: "Normal", chartData: [22, 23, 24, 25, 26, 27, 26, 25, 26, 27, 28, 27, 26, 25, 26, 27, 26, 25, 24] },
      humidity: { count: 52.4, status: "Normal", chartData: [48, 50, 52, 51, 53, 54, 52, 51, 50, 52, 54, 53, 52, 51, 52, 53, 52, 51, 50] },
      soilMoisture: { count: 52.4, status: "Normal", chartData: [50, 51, 52, 53, 52, 51, 50, 52, 53, 54, 53, 52, 51, 52, 53, 52, 51, 50, 52] },
      lightLevel: { count: 426.0, status: "Normal", chartData: [400, 410, 420, 430, 425, 420, 415, 420, 430, 435, 430, 425, 420, 425, 430, 425, 420, 415, 420] },
      overallStatus: { status: "Normal", percentage: 90, metrics: [
        { name: "Temperature", status: "Normal" },
        { name: "Soil Moisture", status: "Warning" },
        { name: "Humidity", status: "Normal" },
        { name: "Light Intensity", status: "Normal" }
      ]}
    }
  },
  {
    name: "Cherry Tomato Green House",
    data: {
      temperature: { count: 24.5, status: "Normal", chartData: [20, 21, 22, 23, 24, 25, 24, 23, 24, 25, 26, 25, 24, 23, 24, 25, 24, 23, 22] },
      humidity: { count: 48.2, status: "Normal", chartData: [45, 47, 49, 48, 50, 51, 49, 48, 47, 49, 51, 50, 49, 48, 49, 50, 49, 48, 47] },
      soilMoisture: { count: 55.8, status: "Normal", chartData: [52, 53, 54, 55, 56, 57, 56, 55, 56, 57, 58, 57, 56, 55, 56, 57, 56, 55, 54] },
      lightLevel: { count: 380.5, status: "Normal", chartData: [360, 370, 380, 390, 385, 380, 375, 380, 390, 395, 390, 385, 380, 385, 390, 385, 380, 375, 380] },
      overallStatus: { status: "Normal", percentage: 95, metrics: [
        { name: "Temperature", status: "Normal" },
        { name: "Soil Moisture", status: "Normal" },
        { name: "Humidity", status: "Normal" },
        { name: "Light Intensity", status: "Normal" }
      ]}
    }
  },
  {
    name: "Cabech Green House",
    data: {
      temperature: { count: 22.3, status: "Normal", chartData: [19, 20, 21, 22, 23, 24, 23, 22, 23, 24, 25, 24, 23, 22, 23, 24, 23, 22, 21] },
      humidity: { count: 60.1, status: "Normal", chartData: [57, 59, 61, 60, 62, 63, 61, 60, 59, 61, 63, 62, 61, 60, 61, 62, 61, 60, 59] },
      soilMoisture: { count: 48.6, status: "Warning", chartData: [45, 46, 47, 48, 49, 50, 49, 48, 49, 50, 51, 50, 49, 48, 49, 50, 49, 48, 47] },
      lightLevel: { count: 410.2, status: "Normal", chartData: [390, 400, 410, 420, 415, 410, 405, 410, 420, 425, 420, 415, 410, 415, 420, 415, 410, 405, 410] },
      overallStatus: { status: "Normal", percentage: 85, metrics: [
        { name: "Temperature", status: "Normal" },
        { name: "Soil Moisture", status: "Warning" },
        { name: "Humidity", status: "Normal" },
        { name: "Light Intensity", status: "Normal" }
      ]}
    }
  }
]

function Dashbord() {
  const [isSlidebarOpen, setIsSlidebarOpen] = useState(false)
  const [selectedGreenhouse, setSelectedGreenhouse] = useState(greenhouses[0])

  const handleToggleSlidebar = () => {
    setIsSlidebarOpen(!isSlidebarOpen)
  }

  const handleSelectGreenhouse = (greenhouse) => {
    setSelectedGreenhouse(greenhouse)
  }

  const iotData = [
    {
      name: "Temperature",
      count: selectedGreenhouse.data.temperature.count,
      units: "°C",
      status: selectedGreenhouse.data.temperature.status,
      minRange: 20,
      maxRange: 30,
      chartData: selectedGreenhouse.data.temperature.chartData,
      color: "orange"
    },
    {
      name: "Humidity",
      count: selectedGreenhouse.data.humidity.count,
      units: "%",
      status: selectedGreenhouse.data.humidity.status,
      minRange: 20,
      maxRange: 30,
      chartData: selectedGreenhouse.data.humidity.chartData,
      color: "blue"
    },
    {
      name: "Soil Moisture",
      count: selectedGreenhouse.data.soilMoisture.count,
      units: "%",
      status: selectedGreenhouse.data.soilMoisture.status,
      minRange: 20,
      maxRange: 30,
      chartData: selectedGreenhouse.data.soilMoisture.chartData,
      color: "green"
    },
    {
      name: "Light Level (AVE)",
      count: selectedGreenhouse.data.lightLevel.count,
      units: "lux",
      status: selectedGreenhouse.data.lightLevel.status,
      minRange: 20,
      maxRange: 30,
      chartData: selectedGreenhouse.data.lightLevel.chartData,
      color: "yellow"
    }
  ]

  return (
    <div className='min-h-screen bg-[#DADACF]'>
      <Slidebar
        isOpen={isSlidebarOpen}
        onToggle={handleToggleSlidebar}
        onSelectGreenhouse={handleSelectGreenhouse}
        user={null}
        greenhouses={greenhouses}
        selectedGreenhouse={selectedGreenhouse.name}
      />

      <div className={`transition-all duration-300 ${isSlidebarOpen ? 'ml-[280px]' : 'ml-0'}`}>
        {/* Header */}
        <Header temperature="21" location="Cloud / Mandy" dateTime="11/03/2025 | 1:23 pm" />

        {/* Main Content */}
        <div className='px-10 py-8 space-y-8'>
          {/* Main Grid - 3 columns layout */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
            {/* Left Column - 2 Metric Cards */}
            <div className='space-y-6'>
              <MetricCard {...iotData[0]} />
              <MetricCard {...iotData[2]} />
            </div>

            {/* Middle Column - 2 Metric Cards */}
            <div className='space-y-6'>
              <MetricCard {...iotData[1]} />
              <MetricCard {...iotData[3]} />
            </div>

            {/* Right Column - GreenHouse Card and Progress Card */}
            <div className='space-y-6'>
              <GreenHouseCard name={selectedGreenhouse.name} image={selectedGreenhouse.image} />
              <ProgressCard
                status={selectedGreenhouse.data.overallStatus.status}
                percentage={selectedGreenhouse.data.overallStatus.percentage}
                metrics={selectedGreenhouse.data.overallStatus.metrics}
              />
            </div>
          </div>

          {/* Report Generation - Full Width */}
          <div className='flex flex-row gap-6'>
            <div className='w-300'>
              <ReportGeneration />
            </div>
            {/* comunity */}
            <div className='w-150'>
              <Comunity />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashbord
