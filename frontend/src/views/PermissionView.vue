<template>
  <a-card>
    <div class="toolbar">
      <span class="tip">
        按角色配置各模块的访问与操作权限，保存后立即对后续请求生效。机构管理与权限配置仅超级管理员可用。
      </span>
      <a-space>
        <a-button :loading="resetting" @click="onReset">恢复默认</a-button>
        <a-button type="primary" :loading="saving" @click="onSave">保存</a-button>
      </a-space>
    </div>

    <a-tabs v-model:activeKey="activeRole">
      <a-tab-pane v-for="role in allRoles" :key="role" :tab="roleLabels[role]">
        <a-alert
          v-if="role === 'super_admin'"
          type="info"
          show-icon
          message="超级管理员拥有全部模块的完整权限，不受矩阵限制，无需配置。"
          style="margin-bottom: 16px"
        />
        <div v-else-if="meta" class="tab-actions">
          <a-space>
            <a @click="onSelectAll(role, true)">全选本角色</a>
            <a @click="onSelectAll(role, false)">清空本角色</a>
          </a-space>
        </div>

        <a-table
          row-key="module"
          :columns="columns"
          :data-source="moduleRows"
          :pagination="false"
          :loading="loading"
          size="middle"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key !== 'module'">
              <a-checkbox
                :checked="isChecked(role, record.module, column.key)"
                :disabled="isDisabled(role, record.module)"
                @change="onToggle(role, record.module, column.key, $event.target.checked)"
              />
            </template>
          </template>
        </a-table>
      </a-tab-pane>
    </a-tabs>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { message, Modal } from 'ant-design-vue'
import {
  getPermissionMetaApi,
  getPermissionsApi,
  resetPermissionsApi,
  savePermissionsApi,
} from '@/api/permissions'
import type { PermissionAction, PermissionMatrix, PermissionMeta, Role } from '@/types'

const roleLabels: Record<Role, string> = {
  super_admin: '超级管理员',
  principal: '校长',
  sales: '销售',
  teacher: '老师',
}

const allRoles: Role[] = ['super_admin', 'principal', 'sales', 'teacher']
// 仅超级管理员可用的模块，非超管角色固定不可配置
const superOnlyModules = ['institutions', 'permissions']

const meta = ref<PermissionMeta | null>(null)
const matrix = ref<PermissionMatrix | null>(null)
const activeRole = ref<Role>('principal')
const loading = ref(false)
const saving = ref(false)
const resetting = ref(false)

const columns = computed(() => {
  const actionColumns = (meta.value?.actions || []).map((a) => ({
    title: a.label,
    key: a.action,
    width: 100,
    align: 'center' as const,
  }))
  return [
    { title: '模块', key: 'module', dataIndex: 'label', width: 180 },
    ...actionColumns,
  ]
})

const moduleRows = computed(() =>
  (meta.value?.modules || []).map((m) => ({ module: m.module, label: m.label })),
)

function isChecked(role: Role, module: string, action: string): boolean {
  return matrix.value?.[role]?.[module]?.includes(action as PermissionAction) ?? false
}

function isDisabled(role: Role, module: string): boolean {
  if (role === 'super_admin') return true
  return superOnlyModules.includes(module)
}

function onToggle(role: Role, module: string, action: string, checked: boolean) {
  if (!matrix.value || isDisabled(role, module)) return
  const current = matrix.value[role][module] || []
  matrix.value[role][module] = checked
    ? [...new Set([...current, action as PermissionAction])]
    : current.filter((a) => a !== action)
}

function onSelectAll(role: Role, checked: boolean) {
  if (!matrix.value || role === 'super_admin') return
  const allActions = (meta.value?.actions || []).map((a) => a.action)
  for (const { module } of meta.value?.modules || []) {
    if (isDisabled(role, module)) continue
    matrix.value[role][module] = checked ? [...allActions] : []
  }
}

async function load() {
  loading.value = true
  try {
    const [metaData, matrixData] = await Promise.all([
      getPermissionMetaApi(),
      getPermissionsApi(),
    ])
    meta.value = metaData
    matrix.value = matrixData
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function buildPayload() {
  const roles = meta.value?.roles || []
  return roles.map((role) => {
    const modules: Record<string, PermissionAction[]> = {}
    for (const { module } of meta.value?.modules || []) {
      modules[module] = matrix.value?.[role]?.[module] || []
    }
    return { role, modules }
  })
}

async function onSave() {
  saving.value = true
  try {
    await savePermissionsApi(buildPayload())
    message.success('权限已保存')
    await load()
  } catch {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

function onReset() {
  Modal.confirm({
    title: '恢复默认权限',
    content: '将校长、销售、老师的权限恢复为系统默认配置，确定继续？',
    okText: '确定',
    cancelText: '取消',
    onOk: async () => {
      resetting.value = true
      try {
        await resetPermissionsApi()
        message.success('已恢复默认权限')
        await load()
      } catch {
        // 拦截器已提示
      } finally {
        resetting.value = false
      }
    },
  })
}

onMounted(load)
</script>

<style scoped>
.toolbar {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.tip {
  color: rgba(0, 0, 0, 0.55);
  font-size: 13px;
}
.tab-actions {
  margin-bottom: 12px;
}
</style>
