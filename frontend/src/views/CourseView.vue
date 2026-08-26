<template>
  <a-card>
    <div class="toolbar">
      <a-space wrap>
        <a-input-search
          v-model:value="keyword"
          placeholder="搜索课程名称 / 代码 / 教师"
          allow-clear
          style="width: 240px"
          @search="onSearch"
        />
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
      <a-space>
        <a-button @click="resetSearch">重置</a-button>
        <a-button v-if="canEdit" type="primary" @click="openCreate">
          <template #icon><PlusOutlined /></template>
          新增课程
        </a-button>
      </a-space>
    </div>

    <a-table
      row-key="id"
      :loading="loading"
      :columns="visibleColumns"
      :data-source="courses"
      :pagination="pagination"
      @change="onTableChange"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'">
          <a-tag :color="record.status === 1 ? 'green' : 'default'">
            {{ record.status === 1 ? '启用' : '停用' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space>
            <a v-if="auth.can('courses', 'edit')" @click="openEdit(record)">编辑</a>
            <a-popconfirm
              v-if="auth.can('courses', 'delete')"
              title="删除后课程将不再显示（已报名记录保留），确定删除？"
              @confirm="onDelete(record)"
            >
              <a class="danger">删除</a>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑课程' : '新增课程'"
      :confirm-loading="submitting"
      @ok="onSubmit"
    >
      <a-form ref="formRef" :model="form" :rules="rules" layout="vertical">
        <a-row :gutter="16">
          <a-col v-if="isSuper" :span="12">
            <a-form-item label="所属机构" name="institution_id">
              <a-select v-model:value="form.institution_id" placeholder="请选择机构">
                <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="课程名称" name="name">
              <a-input v-model:value="form.name" placeholder="请输入课程名称" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="课程代码" name="code">
              <a-input v-model:value="form.code" placeholder="如 MATH101" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="授课教师" name="teacher">
              <a-input v-model:value="form.teacher" placeholder="请输入教师姓名" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="学分" name="credit">
              <a-input-number v-model:value="form.credit" :min="0" :max="99" :step="0.5" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="学时" name="hours">
              <a-input-number v-model:value="form.hours" :min="0" :max="999" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="状态" name="status">
              <a-switch
                v-model:checked="form.status"
                checked-children="启用"
                un-checked-children="停用"
                :checked-value="1"
                :un-checked-value="0"
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="课程描述" name="description">
              <a-textarea v-model:value="form.description" :rows="3" placeholder="课程简介（选填）" />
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
import { createCourseApi, deleteCourseApi, getCoursesApi, updateCourseApi } from '@/api/courses'
import { getInstitutionsAllApi } from '@/api/institutions'
import { useAuthStore } from '@/stores/auth'
import type { Course, CoursePayload } from '@/types'

const auth = useAuthStore()
const isSuper = computed(() => auth.user?.role === 'super_admin')
const canEdit = computed(() => auth.can('courses', 'create'))

const baseColumns = [
  { title: '课程代码', dataIndex: 'code', key: 'code', width: 120 },
  { title: '课程名称', dataIndex: 'name', key: 'name', width: 180 },
  { title: '授课教师', dataIndex: 'teacher', key: 'teacher', width: 110 },
  { title: '学分', dataIndex: 'credit', key: 'credit', width: 80 },
  { title: '学时', dataIndex: 'hours', key: 'hours', width: 80 },
  { title: '状态', key: 'status', width: 90 },
  { title: '课程描述', dataIndex: 'description', key: 'description', ellipsis: true },
]
const institutionColumn = { title: '所属机构', dataIndex: 'institution_name', key: 'institution_name', width: 150 }
const actionColumn = { title: '操作', key: 'action', width: 120 }

const visibleColumns = computed(() => {
  const cols = [...baseColumns]
  if (isSuper.value) cols.splice(1, 0, institutionColumn)
  if (canEdit.value) cols.push(actionColumn)
  return cols
})

const loading = ref(false)
const courses = ref<Course[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')
const institutionFilter = ref<number | undefined>()
const institutions = ref<{ id: number; name: string }[]>([])

const pagination = computed(() => ({
  current: page.value,
  pageSize: pageSize.value,
  total: total.value,
  showSizeChanger: true,
  showTotal: (t: number) => `共 ${t} 条`,
}))

async function load() {
  loading.value = true
  try {
    const data = await getCoursesApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      institution_id: institutionFilter.value,
    })
    courses.value = data.list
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

function resetSearch() {
  keyword.value = ''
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

const emptyForm: CoursePayload & { institution_id?: number } = {
  name: '',
  code: '',
  teacher: '',
  credit: 0,
  hours: 0,
  description: '',
  status: 1,
  institution_id: undefined,
}
const form = reactive({ ...emptyForm })
const rules: Record<string, Rule[]> = {
  name: [{ required: true, message: '请输入课程名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入课程代码', trigger: 'blur' }],
  institution_id: [{ required: true, message: '请选择所属机构', trigger: 'change' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(form, emptyForm, { institution_id: institutionFilter.value })
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: Course) {
  editingId.value = record.id
  Object.assign(form, {
    name: record.name,
    code: record.code,
    teacher: record.teacher || '',
    credit: record.credit,
    hours: record.hours,
    description: record.description || '',
    status: record.status,
    institution_id: record.institution_id,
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
      await updateCourseApi(editingId.value, { ...form })
      message.success('更新成功')
    } else {
      await createCourseApi({ ...form })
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

async function onDelete(record: Course) {
  try {
    await deleteCourseApi(record.id)
    message.success('删除成功')
    if (courses.value.length === 1 && page.value > 1) {
      page.value -= 1
    }
    load()
  } catch {
    // 拦截器已提示
  }
}

onMounted(async () => {
  if (isSuper.value) {
    institutions.value = await getInstitutionsAllApi()
    if (institutions.value.length > 0) {
      institutionFilter.value = institutions.value[0].id
    }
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
