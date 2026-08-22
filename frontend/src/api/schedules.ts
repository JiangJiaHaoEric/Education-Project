import http from './http'
import type { Schedule, SchedulePayload } from '@/types'

export function getSchedulesApi(institutionId: number) {
  return http.get('/schedules', { params: { institution_id: institutionId } }) as Promise<{
    list: Schedule[]
  }>
}

export function createScheduleApi(data: SchedulePayload) {
  return http.post('/schedules', data) as Promise<{ id: number }>
}

export function deleteScheduleApi(id: number) {
  return http.delete(`/schedules/${id}`) as Promise<null>
}

export function addScheduleStudentApi(id: number, studentId: number) {
  return http.post(`/schedules/${id}/students`, { student_id: studentId }) as Promise<null>
}

export function removeScheduleStudentApi(id: number, studentId: number) {
  return http.delete(`/schedules/${id}/students/${studentId}`) as Promise<null>
}
