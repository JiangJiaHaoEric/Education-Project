import http from './http'
import type { PermissionMatrix, PermissionMeta, PermissionSaveItem } from '@/types'

export function getMyPermissionsApi() {
  return http.get('/permissions/my') as Promise<string[]>
}

export function getPermissionMetaApi() {
  return http.get('/permissions/meta') as Promise<PermissionMeta>
}

export function getPermissionsApi() {
  return http.get('/permissions') as Promise<PermissionMatrix>
}

export function savePermissionsApi(permissions: PermissionSaveItem[]) {
  return http.put('/permissions', { permissions }) as Promise<null>
}

export function resetPermissionsApi() {
  return http.post('/permissions/reset') as Promise<null>
}
