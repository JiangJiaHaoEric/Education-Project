import http from './http'
import type { EnrollmentPayload, PageResult, Student, StudentPayload } from '@/types'

export interface StudentQuery {
  page: number
  pageSize: number
  keyword?: string
  teacher_id?: number
  course_id?: number
  status?: string
  institution_id?: number
  all_students?: number
}

export function getStudentsApi(params: StudentQuery) {
  return http.get('/students', { params }) as Promise<PageResult<Student>>
}

export function createStudentApi(data: StudentPayload) {
  return http.post('/students', data) as Promise<{ id: number }>
}

export function updateStudentApi(id: number, data: Partial<StudentPayload>) {
  return http.put(`/students/${id}`, data) as Promise<null>
}

export function deleteStudentApi(id: number) {
  return http.delete(`/students/${id}`) as Promise<null>
}

export function addStudentCourseApi(id: number, data: EnrollmentPayload) {
  return http.post(`/students/${id}/courses`, data) as Promise<null>
}

export function updateStudentCourseApi(id: number, enrollId: number, data: EnrollmentPayload) {
  return http.put(`/students/${id}/courses/${enrollId}`, data) as Promise<null>
}

export function deleteStudentCourseApi(id: number, enrollId: number) {
  return http.delete(`/students/${id}/courses/${enrollId}`) as Promise<null>
}
