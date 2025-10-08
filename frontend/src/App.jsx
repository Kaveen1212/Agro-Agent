import './index.css'
import { Routes, Route } from 'react-router-dom'
import Background from './Chatbot/Background'
import AdminBackground from './admin/AdminBackground'


function App() {
  return (
    <Routes>
      <Route path="/" element={<Background />} />
      <Route path="/admin" element={<AdminBackground />} />
    </Routes>
  )
}

export default App
