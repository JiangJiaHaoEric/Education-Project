import http from './http'
import type { Institution, PageResult } from '@/types'

export interface InstitutionQuery {
  page: number
  pageSize: number
  keyword?: string
}

export interface InstitutionPayload {
  name: string
  contact_name?: string
  contact_phone?: string
  status?: number
}

export function getInstitutionsApi(params: InstitutionQuery) {
  return http.get('/institutions', { params }) as Promise<PageResult<Institution>>
}

export function getInstitutionsAllApi() {
  return http.get('/institutions/all') as Promise<Pick<Institution, 'id' | 'name' | 'status'>[]>
}

export function createInstitutionApi(data: InstitutionPayload) {
  return http.post('/institutions', data) as Promise<{ id: number }>
}

export function updateInstitutionApi(id: number, data: Partial<InstitutionPayload>) {
  return http.put(`/institutions/${id}`, data) as Promise<null>
}
