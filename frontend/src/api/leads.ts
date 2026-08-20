import http from './http'
import type { Lead, LeadEnrollPayload, LeadPayload, PageResult } from '@/types'

export interface LeadQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  source?: string
  institution_id?: number
  /** 1 = 只看跟进销售为空的待分配线索 */
  unassigned?: number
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

export function assignLeadsApi(ids: number[], ownerId: number) {
  return http.post('/leads/assign', { ids, owner_id: ownerId }) as Promise<{ updated: number }>
}

export function enrollLeadsApi(ids: number[], data: LeadEnrollPayload) {
  return http.post('/leads/enroll', { ids, ...data }) as Promise<{ created: number }>
}
