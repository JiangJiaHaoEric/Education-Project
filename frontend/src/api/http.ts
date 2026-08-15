import axios from 'axios'
import { message } from 'ant-design-vue'

const TOKEN_KEY = 'edumanage_token_v2'

export function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    const body = response.data
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === 0) return body.data
      return Promise.reject(new Error(body.message || '请求失败'))
    }
    return body
  },
  (error) => {
    const status = error.response?.status
    if (status === 401) {
      clearToken()
      if (window.location.pathname !== '/login') {
        message.error('登录已过期，请重新登录')
        window.location.href = '/login'
      }
    } else {
      const msg = error.response?.data?.message || error.message || '网络错误'
      message.error(msg)
    }
    return Promise.reject(error)
  },
)

export default http
