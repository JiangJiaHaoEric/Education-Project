<template>
  <a-card>
    <div class="toolbar">
      <a-space wrap>
        <a-input-search
          v-model:value="keyword"
          placeholder="搜索用户名 / 姓名 / 手机号"
          allow-clear
          style="width: 240px"
          @search="onSearch"
        />
        <a-select v-model:value="roleFilter" placeholder="角色" allow-clear style="width: 140px" @change="onSearch">
          <a-select-option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}</a-select-option>
        </a-select>
        <a-select
          v-if="isSuper"
          v-model:value="institutionFilter"
          placeholder="机构"
          allow-clear
          style="width: 180px"
          @change="onSearch"
        >
          <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
        </a-select>
      </a-space>
      <a-button v-if="auth.can('users', 'create')" type="primary" @click="openCreate">
        <template #icon><PlusOutlined /></template>
        新增账号
      </a-button>
    </div>

    <a-table
      row-key="id"
      :loading="loading"
      :columns="columns"
      :data-source="list"
      :pagination="pagination"
      @change="onTableChange"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'role'">
          <a-tag :color="roleColors[record.role]">{{ roleLabels[record.role] }}</a-tag>
        </template>
        <template v-else-if="column.key === 'status'">
          <a-tag :color="record.status === 1 ? 'green' : 'default'">
            {{ record.status === 1 ? '启用' : '停用' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space>
            <a v-if="auth.can('users', 'edit')" @click="openEdit(record)">编辑</a>
            <a-popconfirm
              v-if="auth.can('users', 'delete')"
              title="停用后该账号将无法登录，确定停用？"
              @confirm="onDelete(record)"
            >
              <a class="danger">停用</a>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑账号' : '新增账号'"
      :confirm-loading="submitting"
      @ok="onSubmit"
    >
      <a-form ref="formRef" :model="form" :rules="rules" layout="vertical">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="用户名" name="username">
              <a-input v-model:value="form.username" :disabled="!!editingId" placeholder="登录名" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item :label="editingId ? '重置密码' : '密码'" name="password">
              <a-input-password v-model:value="form.password" :placeholder="editingId ? '留空则不修改' : '请输入密码'" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="姓名" name="name">
              <a-input v-model:value="form.name" placeholder="请输入姓名" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="手机号" name="phone">
              <a-input v-model:value="form.phone" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="角色" name="role">
              <a-select v-model:value="form.role" placeholder="请选择角色">
                <a-select-option v-for="r in creatableRoles" :key="r.value" :value="r.value">{{ r.label }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col v-if="isSuper" :span="12">
            <a-form-item label="所属机构" name="institution_id">
              <a-select
                v-model:value="form.institution_id"
                placeholder="超级管理员可留空"
                allow-clear
              >
                <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { PlusOutlined } from '@ant-design/icons-vue'
import {
  createUserApi,
  deleteUserApi,
  getUsersApi,
  updateUserApi,
} from '@/api/users'
import { getInstitutionsAllApi } from '@/api/institutions'
import { useAuthStore } from '@/stores/auth'
import type { Role, UserRecord } from '@/types'

const roleLabels: Record<string, string> = {
  super_admin: '超级管理员',
  principal: '校长',
  sales: '销售',
  teacher: '老师',
}
const roleColors: Record<string, string> = {
  super_admin: 'purple',
  principal: 'gold',
  sales: 'blue',
  teacher: 'green',
}
const roleOptions = [
  { value: 'super_admin', label: '超级管理员' },
  { value: 'principal', label: '校长' },
  { value: 'sales', label: '销售' },
  { value: 'teacher', label: '老师' },
]

const columns = [
  { title: '用户名', dataIndex: 'username', key: 'username', width: 140 },
  { title: '姓名', dataIndex: 'name', key: 'name', width: 120 },
  { title: '手机号', dataIndex: 'phone', key: 'phone', width: 130 },
  { title: '角色', key: 'role', width: 110 },
  { title: '所属机构', dataIndex: 'institution_name', key: 'institution_name', width: 160 },
  { title: '状态', key: 'status', width: 80 },
  { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
  { title: '操作', key: 'action', width: 120 },
]

const auth = useAuthStore()
const isSuper = computed(() => auth.user?.role === 'super_admin')

const loading = ref(false)
const list = ref<UserRecord[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')
const roleFilter = ref<string | undefined>()
const institutionFilter = ref<number | undefined>()
const institutions = ref<{ id: number; name: string }[]>([])

const pagination = computed(() => ({
  current: page.value,
  pageSize: pageSize.value,
  total: total.value,
  showSizeChanger: true,
  showTotal: (t: number) => `共 ${t} 条`,
}))

const creatableRoles = computed(() =>
  isSuper.value ? roleOptions : roleOptions.filter((r) => r.value !== 'super_admin'),
)

async function load() {
  loading.value = true
  try {
    const data = await getUsersApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      role: roleFilter.value || undefined,
      institution_id: institutionFilter.value,
    })
    list.value = data.list
    total.value = data.total
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function onSearch() {
  page.value = 1
  load()
}

function onTableChange(pag: { current?: number; pageSize?: number }) {
  page.value = pag.current || 1
  pageSize.value = pag.pageSize || 10
  load()
}

const formRef = ref<FormInstance>()
const modalOpen = ref(false)
const submitting = ref(false)
const editingId = ref<number | null>(null)

const emptyForm = {
  username: '',
  password: '',
  name: '',
  phone: '',
  role: 'sales' as Role,
  institution_id: undefined as number | undefined,
}
const form = reactive({ ...emptyForm })
const rules: Record<string, Rule[]> = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(form, emptyForm)
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: UserRecord) {
  editingId.value = record.id
  Object.assign(form, {
    username: record.username,
    password: '',
    name: record.name,
    phone: record.phone || '',
    role: record.role,
    institution_id: record.institution_id || undefined,
  })
  modalOpen.value = true
  formRef.value?.clearValidate()
}

async function onSubmit() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  submitting.value = true
  try {
    if (editingId.value) {
      await updateUserApi(editingId.value, {
        name: form.name,
        phone: form.phone,
        role: form.role,
        password: form.password || undefined,
        institution_id: isSuper.value ? form.institution_id : undefined,
      })
      message.success('更新成功')
    } else {
      await createUserApi({
        username: form.username,
        password: form.password,
        name: form.name,
        phone: form.phone,
        role: form.role,
        institution_id: isSuper.value ? form.institution_id : undefined,
      })
      message.success('新增成功')
    }
    modalOpen.value = false
    load()
  } catch {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onDelete(record: UserRecord) {
  try {
    await deleteUserApi(record.id)
    message.success('已停用')
    load()
  } catch {
    // 拦截器已提示
  }
}

onMounted(async () => {
  if (isSuper.value) {
    institutions.value = await getInstitutionsAllApi()
  }
  load()
})
</script>

<style scoped>
.toolbar {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.danger {
  color: #ff4d4f;
}
</style>
