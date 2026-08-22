import http from './http'
import type { Lesson, LessonPayload, LessonStudent } from '@/types'

export interface LessonQuery {
  schedule_id?: number
  institution_id?: number
  date_from?: string
  date_to?: string
  with_students?: number
}

export function getLessonsApi(params: LessonQuery) {
  return http.get('/lessons', { params }) as Promise<{ list: Lesson[] }>
}

export function getLessonApi(id: number) {
  return http.get(`/lessons/${id}`) as Promise<Lesson>
}

export function createLessonApi(data: LessonPayload) {
  return http.post('/lessons', data) as Promise<{ id: number }>
}

export function updateLessonApi(id: number, data: Partial<LessonPayload>) {
  return http.put(`/lessons/${id}`, data) as Promise<null>
}

export function saveLessonAttendanceApi(
  id: number,
  items: { student_id: number; status: LessonStudent['status']; remark?: string }[],
) {
  return http.put(`/lessons/${id}/attendance`, { items }) as Promise<null>
}

export function deleteLessonApi(id: number) {
  return http.delete(`/lessons/${id}`) as Promise<null>
}
