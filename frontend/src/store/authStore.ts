import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { authApi } from '../services/authApi'
import type { UserDto } from '../types'

interface AuthState {
  user: UserDto | null
  token: string | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<UserDto>
  logout: () => void
}

export const authStore = create<AuthState>()(persist((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  async login(username, password) {
    set({ isLoading: true })
    try {
      const result = await authApi.login(username, password)
      set({ user: result.user, token: result.accessToken })
    } finally {
      set({ isLoading: false })
    }
  },
  async register(username, email, password) {
    set({ isLoading: true })
    try {
      return await authApi.register(username, email, password)
    } finally {
      set({ isLoading: false })
    }
  },
  logout() {
    const userId = get().user?.id
    if (userId) {
      const prefix = `docmind:${userId}:`
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index)
        if (key?.startsWith(prefix)) localStorage.removeItem(key)
      }
    }
    set({ user: null, token: null, isLoading: false })
    window.dispatchEvent(new Event('docmind:logout'))
  },
}), {
  name: 'docmind-auth',
  storage: createJSONStorage(() => localStorage),
  partialize: ({ user, token }) => ({ user, token }),
}))

export function getAccessToken(): string | null {
  const token = authStore.getState().token
  if (token) return token

  const persisted = localStorage.getItem('docmind-auth')
  if (!persisted) return null
  try {
    const state = JSON.parse(persisted)?.state
    return typeof state?.token === 'string' ? state.token : null
  } catch {
    return null
  }
}
