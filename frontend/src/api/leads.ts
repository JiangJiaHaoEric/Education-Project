import http from './http'
import type { Lead, LeadPayload, PageResult } from '@/types'

export interface LeadQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  source?: string
  institution_id?: number
}

export function getLeadsApi(params: LeadQuery) {
  return http.get('/leads', { params }) as Promise<PageResult<Lead>>
}

export function createLeadApi(data: LeadPayload) {
  return http.post('/leads', data) as Promise<{ id: number }>
}

export function updateLeadApi(id: number, data: Partial<LeadPayload>) {
  return http.put(`/leads/${id}`, data) as Promise<null>
}

export function deleteLeadApi(id: number) {
  return http.delete(`/leads/${id}`) as Promise<null>
}
