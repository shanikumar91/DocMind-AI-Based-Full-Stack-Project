import { Navigate, Outlet } from 'react-router-dom'
import { authStore } from '../store/authStore'

export default function ProtectedRoute() {
  const isAuthenticated = authStore((state) => Boolean(state.user && state.token))
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />
}
