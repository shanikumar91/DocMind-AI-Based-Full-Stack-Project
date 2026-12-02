import type { LoginResponse, UserDto } from '../types'
import { api } from './api'

export const authApi = {
  async login(username: string, password: string): Promise<LoginResponse> {
    return api.post('/auth/login', { username, password })
  },
  async register(username: string, email: string, password: string): Promise<UserDto> {
    return api.post('/auth/register', { username, email, password })
  },
}
