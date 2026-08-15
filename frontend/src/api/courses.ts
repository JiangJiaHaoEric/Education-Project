import http from './http'
import type { Course, CoursePayload, PageResult } from '@/types'

export interface CourseQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: number
  institution_id?: number
}

export function getCoursesApi(params: CourseQuery) {
  return http.get('/courses', { params }) as Promise<PageResult<Course>>
}

export function getCoursesAllApi(institutionId: number) {
  return http.get('/courses/all', { params: { institution_id: institutionId } }) as Promise<Course[]>
}

export function createCourseApi(data: CoursePayload) {
  return http.post('/courses', data) as Promise<{ id: number }>
}

export function updateCourseApi(id: number, data: Partial<CoursePayload>) {
  return http.put(`/courses/${id}`, data) as Promise<null>
}

export function deleteCourseApi(id: number) {
  return http.delete(`/courses/${id}`) as Promise<null>
}
