import http from './http'
import type { Classroom, ClassroomPayload } from '@/types'

export function getClassroomsApi(institutionId: number) {
  return http.get('/classrooms', { params: { institution_id: institutionId } }) as Promise<Classroom[]>
}

export function createClassroomApi(data: ClassroomPayload) {
  return http.post('/classrooms', data) as Promise<{ id: number }>
}

export function updateClassroomApi(id: number, data: Partial<ClassroomPayload>) {
  return http.put(`/classrooms/${id}`, data) as Promise<null>
}

export function deleteClassroomApi(id: number) {
  return http.delete(`/classrooms/${id}`) as Promise<null>
}
