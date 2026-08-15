import http from './http'
import type { DictGroup, DictItem } from '@/types'

export function getDictGroupedApi() {
  return http.get('/dict') as Promise<DictGroup>
}

export function getDictAllApi() {
  return http.get('/dict/all') as Promise<DictItem[]>
}

export interface DictPayload {
  type_code: string
  item_key: string
  item_value: string
  sort?: number
  enabled?: number
}

export function createDictApi(data: DictPayload) {
  return http.post('/dict', data) as Promise<{ id: number }>
}

export function updateDictApi(id: number, data: Partial<DictPayload>) {
  return http.put(`/dict/${id}`, data) as Promise<null>
}

export function deleteDictApi(id: number) {
  return http.delete(`/dict/${id}`) as Promise<null>
}
