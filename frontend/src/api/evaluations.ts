import http from './http'
import type { Evaluation, PageResult } from '@/types'

export interface EvaluationQuery {
  page: number
  pageSize: number
  student_id?: number
  teacher_id?: number
  institution_id?: number
}

export interface EvaluationPayload {
  student_id: number
  stars: number
  remark?: string
  eval_date: string
}

export function getEvaluationsApi(params: EvaluationQuery) {
  return http.get('/evaluations', { params }) as Promise<PageResult<Evaluation>>
}

export function getMyStudentsApi() {
  return http.get('/evaluations/students') as Promise<{ id: number; name: string; parent_phone: string }[]>
}

export function createEvaluationApi(data: EvaluationPayload) {
  return http.post('/evaluations', data) as Promise<{ id: number }>
}
