import axios from 'axios'
import { authStore, getAccessToken } from '../store/authStore'

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

export const api = axios.create({ baseURL })

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => {
    const url = response.config.url || ''
    if (/\/auth\/(login|register)(?:\?|$)/.test(url)) return response.data
    const payload = response.data
    return payload && Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload
  },
  (error) => {
    const url = error.config?.url || ''
    const isAuthRequest = /\/auth\/(login|register)(?:\?|$)/.test(url)
    if (error.response?.status === 401 && !isAuthRequest) {
      authStore.getState().logout()
      if (window.location.pathname !== '/login') window.location.assign('/login')
    }
    return Promise.reject(error)
  },
)

export const getApiBaseUrl = () => baseURL
export const getBackendOrigin = () => baseURL.startsWith('http') ? baseURL.replace(/\/api\/v1$/, '') : ''
