import http from './http'
import type { PageResult, Role, UserRecord } from '@/types'

export interface UserQuery {
  page: number
  pageSize: number
  keyword?: string
  role?: string
  institution_id?: number
}

export interface UserPayload {
  username: string
  password?: string
  name: string
  phone?: string
  role: Role
  institution_id?: number
  status?: number
}

export function getUsersApi(params: UserQuery) {
  return http.get('/users', { params }) as Promise<PageResult<UserRecord>>
}

export function getTeachersApi(institutionId: number) {
  return http.get('/users/teachers', { params: { institution_id: institutionId } }) as Promise<
    { id: number; name: string; phone: string }[]
  >
}

export function getSalesApi(institutionId?: number) {
  return http.get('/users/sales', {
    params: institutionId ? { institution_id: institutionId } : undefined,
  }) as Promise<{ id: number; name: string; phone: string }[]>
}

export function createUserApi(data: UserPayload) {
  return http.post('/users', data) as Promise<{ id: number }>
}

export function updateUserApi(id: number, data: Partial<UserPayload>) {
  return http.put(`/users/${id}`, data) as Promise<null>
}

export function deleteUserApi(id: number) {
  return http.delete(`/users/${id}`) as Promise<null>
}
