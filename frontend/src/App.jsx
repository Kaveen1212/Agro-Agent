import './index.css'
import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Background from './Chatbot/Background'
import AdminBackground from './admin/AdminBackground'
import Dashboard from './GreenHouse/Dashbord'
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import {auth} from './firebase'
import { onAuthStateChanged } from 'firebase/auth';

// Protected Route Component
function ProtectedRoute({ user, children, loading }) {
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fffaef]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#6C7C59] mx-auto"></div>
          <p className="mt-4 text-[#6C7C59]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <Routes>
      {/* Protected Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <Background user={user} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <AdminBackground user={user} />
          </ProtectedRoute>
        }
      />

      <Route
        path='/greenhouse'
        element={
          <ProtectedRoute user={user} loading={loading}>
            <Dashboard />
          </ProtectedRoute>
        }
        />

      {/* Public Routes - Redirect to home if already logged in */}
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={user ? <Navigate to="/" replace /> : <Signup />}
      />
    </Routes>
  )
}

export default App
