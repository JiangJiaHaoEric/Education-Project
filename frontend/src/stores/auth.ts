import { defineStore } from 'pinia'
import { loginApi } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/api/http'
import type { UserInfo } from '@/types'

const USER_KEY = 'edumanage_user_v2'

function readStoredUser(): UserInfo | null {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

interface AuthState {
  token: string
  user: UserInfo | null
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: getToken(),
    user: readStoredUser(),
  }),
  getters: {
    isLoggedIn: (state) => !!state.token,
  },
  actions: {
    async login(username: string, password: string) {
      const { token, user } = await loginApi({ username, password })
      this.token = token
      this.user = user
      setToken(token)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
    },
    logout() {
      this.token = ''
      this.user = null
      clearToken()
      localStorage.removeItem(USER_KEY)
    },
  },
})
