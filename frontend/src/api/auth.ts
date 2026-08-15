import http from './http'
import type { LoginResult, UserInfo } from '@/types'

export function loginApi(data: { username: string; password: string }) {
  return http.post('/auth/login', data) as Promise<LoginResult>
}

export function getProfileApi() {
  return http.get('/auth/me') as Promise<UserInfo>
}
