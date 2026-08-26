import { defineStore } from 'pinia'
import { loginApi } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/api/http'
import { getMyPermissionsApi } from '@/api/permissions'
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
  permissions: string[]
  permissionsLoaded: boolean
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: getToken(),
    user: readStoredUser(),
    permissions: [],
    permissionsLoaded: false,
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
      await this.loadPermissions()
    },
    async loadPermissions() {
      try {
        this.permissions = await getMyPermissionsApi()
      } catch {
        this.permissions = []
      }
      this.permissionsLoaded = true
    },
    async ensurePermissions() {
      if (!this.permissionsLoaded) {
        await this.loadPermissions()
      }
    },
    can(module: string, action: string): boolean {
      if (this.user?.role === 'super_admin') return true
      return this.permissions.includes(`${module}:${action}`)
    },
    logout() {
      this.token = ''
      this.user = null
      this.permissions = []
      this.permissionsLoaded = false
      clearToken()
      localStorage.removeItem(USER_KEY)
    },
  },
})
