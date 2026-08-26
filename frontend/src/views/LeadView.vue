<template>
  <a-card>
    <template v-if="mode === 'list'">
      <div class="toolbar">
        <a-space wrap>
          <a-input-search
            v-model:value="keyword"
            placeholder="搜索姓名 / 电话"
            allow-clear
            style="width: 220px"
            @search="onSearch"
          />
          <a-select v-model:value="statusFilter" placeholder="状态" allow-clear style="width: 120px" @change="onSearch">
            <a-select-option v-for="s in statusOptions" :key="s.item_key" :value="s.item_key">
              {{ s.item_value }}
            </a-select-option>
          </a-select>
          <a-select v-model:value="sourceFilter" placeholder="来源" allow-clear style="width: 130px" @change="onSearch">
            <a-select-option v-for="s in sourceOptions" :key="s.item_key" :value="s.item_key">
              {{ s.item_value }}
            </a-select-option>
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
        <a-space>
          <a-button
            v-if="auth.can('leads', 'edit')"
            type="primary"
            :disabled="mainSelectedRowKeys.length === 0"
            @click="openEnroll"
          >
            <template #icon><UserAddOutlined /></template>
            去报名
          </a-button>
          <a-button v-if="canAssign" @click="enterAssignMode">
            <template #icon><AppIcon name="lead" :size="14" mono /></template>
            线索分配
          </a-button>
          <a-button v-if="auth.can('leads', 'create')" type="primary" @click="openCreate">
            <template #icon><PlusOutlined /></template>
            新增线索
          </a-button>
        </a-space>
      </div>

      <a-table
        row-key="id"
        :loading="loading"
        :columns="columns"
        :data-source="list"
        :pagination="pagination"
        :row-selection="mainRowSelection"
        @change="onTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'source'">
            <a-tag>{{ sourceMap[record.source] || record.source }}</a-tag>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColors[record.status] || 'default'">
              {{ statusMap[record.status] || record.status }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'created_at'">
            {{ record.created_at ? dayjs(record.created_at).format('YYYY-MM-DD HH:mm:ss') : '-' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a v-if="auth.can('leads', 'edit')" @click="openEdit(record)">编辑</a>
              <a-popconfirm
                v-if="auth.can('leads', 'delete')"
                title="确定删除该线索？"
                @confirm="onDelete(record)"
              >
                <a class="danger">删除</a>
              </a-popconfirm>
            </a-space>
          </template>
        </template>
      </a-table>
    </template>

    <template v-else>
      <div class="toolbar">
        <div class="assign-title">
          <AppIcon name="lead" :size="16" mono />
          <span>待分配线索（跟进销售为空）</span>
          <a class="assign-back" @click="mode = 'list'">返回线索列表</a>
        </div>
        <a-space>
          <a-select
            v-if="isSuper"
            v-model:value="institutionFilter"
            placeholder="机构"
            allow-clear
            style="width: 180px"
            @change="onAssignSearch"
          >
            <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
          </a-select>
          <a-button type="primary" :disabled="selectedRowKeys.length === 0" @click="openAssign">
            <template #icon><AppIcon name="user" :size="14" mono /></template>
            分配
          </a-button>
        </a-space>
      </div>

      <a-table
        row-key="id"
        :loading="assignLoading"
        :columns="assignColumns"
        :data-source="assignList"
        :pagination="assignPagination"
        :row-selection="rowSelection"
        @change="onAssignTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'source'">
            <a-tag>{{ sourceMap[record.source] || record.source }}</a-tag>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColors[record.status] || 'default'">
              {{ statusMap[record.status] || record.status }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'created_at'">
            {{ record.created_at ? dayjs(record.created_at).format('YYYY-MM-DD HH:mm:ss') : '-' }}
          </template>
        </template>
      </a-table>
    </template>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑线索' : '新增线索'"
      :confirm-loading="submitting"
      @ok="onSubmit"
    >
      <a-form ref="formRef" :model="form" :rules="rules" layout="vertical">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="姓名" name="name">
              <a-input v-model:value="form.name" placeholder="潜在学员姓名" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="联系电话" name="phone">
              <a-input v-model:value="form.phone" placeholder="联系电话" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="线索来源" name="source">
              <a-select v-model:value="form.source" placeholder="请选择">
                <a-select-option v-for="s in sourceOptions" :key="s.item_key" :value="s.item_key">
                  {{ s.item_value }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="线索状态" name="status">
              <a-select v-model:value="form.status" placeholder="请选择">
                <a-select-option v-for="s in statusOptions" :key="s.item_key" :value="s.item_key">
                  {{ s.item_value }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col v-if="isSuper" :span="12">
            <a-form-item label="所属机构" name="institution_id">
              <a-select v-model:value="form.institution_id" placeholder="请选择机构">
                <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="意向课程" name="intent_course">
              <a-input v-model:value="form.intent_course" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" name="remark">
              <a-textarea v-model:value="form.remark" :rows="2" placeholder="选填" />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>

    <a-modal
      v-model:open="assignModalOpen"
      title="线索分配"
      :confirm-loading="assignSubmitting"
      @ok="onAssignSubmit"
    >
      <a-form layout="vertical">
        <a-form-item label="分配人">
          <a-select v-model:value="assignOwnerId" placeholder="请选择销售">
            <a-select-option v-for="s in salesOptions" :key="s.id" :value="s.id">
              {{ s.name }}
            </a-select-option>
          </a-select>
        </a-form-item>
        <div class="assign-tip">将把选中的 {{ selectedRowKeys.length }} 条线索分配给该销售</div>
      </a-form>
    </a-modal>

    <a-modal
      v-model:open="enrollModalOpen"
      title="线索报名"
      :confirm-loading="enrollSubmitting"
      @ok="onEnrollSubmit"
    >
      <div class="enroll-tip">将为勾选的 {{ mainSelectedRowKeys.length }} 条线索建档并报名（姓名、电话取自线索）</div>
      <a-form ref="enrollFormRef" :model="enrollForm" :rules="enrollRules" layout="vertical">
        <a-form-item label="报名课程" name="course_id">
          <a-select v-model:value="enrollForm.course_id" placeholder="请选择课程">
            <a-select-option v-for="c in courseOptions" :key="c.id" :value="c.id">{{ c.name }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="选择老师" name="teacher_id">
              <a-select v-model:value="enrollForm.teacher_id" placeholder="请选择老师">
                <a-select-option v-for="t in teacherOptions" :key="t.id" :value="t.id">{{ t.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="费用" name="pay_amount">
              <a-input-number
                v-model:value="enrollForm.pay_amount"
                :min="0"
                :precision="2"
                placeholder="报名费用"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="支付方式" name="pay_method">
              <a-select v-model:value="enrollForm.pay_method" placeholder="请选择">
                <a-select-option v-for="m in payMethodOptions" :key="m.item_key" :value="m.item_key">
                  {{ m.item_value }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="签约销售" name="sign_sales_id">
              <a-select v-model:value="enrollForm.sign_sales_id" placeholder="请选择销售">
                <a-select-option v-for="s in enrollSalesOptions" :key="s.id" :value="s.id">
                  {{ s.name }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="渠道来源" name="channel">
              <a-select v-model:value="enrollForm.channel" placeholder="请选择">
                <a-select-option v-for="s in sourceOptions" :key="s.item_key" :value="s.item_key">
                  {{ s.item_value }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="报名时间" name="pay_time">
              <a-date-picker v-model:value="enrollForm.pay_time" show-time format="YYYY-MM-DD HH:mm:ss" style="width: 100%" />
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
import dayjs, { type Dayjs } from 'dayjs'
import { PlusOutlined, UserAddOutlined } from '@ant-design/icons-vue'
import {
  assignLeadsApi,
  createLeadApi,
  deleteLeadApi,
  enrollLeadsApi,
  getLeadsApi,
  updateLeadApi,
} from '@/api/leads'
import { getCoursesAllApi } from '@/api/courses'
import { getDictGroupedApi } from '@/api/dict'
import { getInstitutionsAllApi } from '@/api/institutions'
import { getSalesApi, getTeachersApi } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import type { DictOption, Lead } from '@/types'

const statusColors: Record<string, string> = {
  pending: 'orange',
  following: 'blue',
  enrolled: 'green',
  lost: 'default',
}

const columns = [
  { title: '姓名', dataIndex: 'name', key: 'name', width: 100 },
  { title: '联系电话', dataIndex: 'phone', key: 'phone', width: 130 },
  { title: '来源', key: 'source', width: 110 },
  { title: '状态', key: 'status', width: 100 },
  { title: '跟进销售', dataIndex: 'owner_name', key: 'owner_name', width: 110 },
  { title: '意向课程', dataIndex: 'intent_course', key: 'intent_course', width: 130 },
  { title: '备注', dataIndex: 'remark', key: 'remark', ellipsis: true },
  { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
  { title: '操作', key: 'action', width: 120 },
]

const auth = useAuthStore()
const isSuper = computed(() => auth.user?.role === 'super_admin')
const canAssign = computed(() => auth.can('leads', 'edit'))
const mode = ref<'list' | 'assign'>('list')

const loading = ref(false)
const list = ref<Lead[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const mainSelectedRowKeys = ref<number[]>([])
const keyword = ref('')
const statusFilter = ref<string | undefined>()
const sourceFilter = ref<string | undefined>()
const institutionFilter = ref<number | undefined>()
const institutions = ref<{ id: number; name: string }[]>([])
const sourceOptions = ref<DictOption[]>([])
const statusOptions = ref<DictOption[]>([])
const sourceMap = ref<Record<string, string>>({})
const statusMap = ref<Record<string, string>>({})

const pagination = computed(() => ({
  current: page.value,
  pageSize: pageSize.value,
  total: total.value,
  showSizeChanger: true,
  showTotal: (t: number) => `共 ${t} 条`,
}))

const mainRowSelection = computed(() => ({
  selectedRowKeys: mainSelectedRowKeys.value,
  getCheckboxProps: (record: Lead) => ({ disabled: record.status === 'enrolled' }),
  onChange: (keys: (string | number)[]) => {
    mainSelectedRowKeys.value = keys.map(Number)
  },
}))

const assignLoading = ref(false)
const assignList = ref<Lead[]>([])
const assignTotal = ref(0)
const assignPage = ref(1)
const assignPageSize = ref(10)
const selectedRowKeys = ref<number[]>([])
const assignColumns = [
  { title: '姓名', dataIndex: 'name', key: 'name', width: 100 },
  { title: '联系电话', dataIndex: 'phone', key: 'phone', width: 130 },
  { title: '来源', key: 'source', width: 110 },
  { title: '状态', key: 'status', width: 100 },
  { title: '意向课程', dataIndex: 'intent_course', key: 'intent_course', width: 130 },
  { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
]
const assignPagination = computed(() => ({
  current: assignPage.value,
  pageSize: assignPageSize.value,
  total: assignTotal.value,
  showSizeChanger: true,
  showTotal: (t: number) => `共 ${t} 条`,
}))
const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys: (string | number)[]) => {
    selectedRowKeys.value = keys.map(Number)
  },
}))

async function load() {
  loading.value = true
  try {
    const data = await getLeadsApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      status: statusFilter.value || undefined,
      source: sourceFilter.value || undefined,
      institution_id: institutionFilter.value,
    })
    list.value = data.list
    console.log("线索列表:",list.value)
    total.value = data.total
    const ids = new Set(data.list.map((item) => item.id))
    mainSelectedRowKeys.value = mainSelectedRowKeys.value.filter((key) => ids.has(key))
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function currentInstitutionId(): number | undefined {
  return isSuper.value ? institutionFilter.value : auth.user?.institution_id || undefined
}

const enrollFormRef = ref<FormInstance>()
const enrollModalOpen = ref(false)
const enrollSubmitting = ref(false)
const courseOptions = ref<{ id: number; name: string }[]>([])
const teacherOptions = ref<{ id: number; name: string }[]>([])
const enrollSalesOptions = ref<{ id: number; name: string; phone: string }[]>([])
const payMethodOptions = ref<DictOption[]>([])

const emptyEnrollForm = {
  course_id: undefined as number | undefined,
  teacher_id: undefined as number | undefined,
  pay_amount: 0,
  pay_method: undefined as string | undefined,
  sign_sales_id: undefined as number | undefined,
  channel: undefined as string | undefined,
  pay_time: dayjs() as Dayjs | null,
}
const enrollForm = reactive({ ...emptyEnrollForm })
const enrollRules: Record<string, Rule[]> = {
  course_id: [{ required: true, message: '请选择报名课程', trigger: 'change' }],
  teacher_id: [{ required: true, message: '请选择老师', trigger: 'change' }],
  pay_amount: [{ required: true, message: '请输入费用', trigger: 'change' }],
  pay_method: [{ required: true, message: '请选择支付方式', trigger: 'change' }],
  sign_sales_id: [{ required: true, message: '请选择签约销售', trigger: 'change' }],
  channel: [{ required: true, message: '请选择渠道来源', trigger: 'change' }],
}

async function openEnroll() {
  const selected = list.value.filter((r) => mainSelectedRowKeys.value.includes(r.id))
  if (selected.length === 0) {
    message.warning('请先勾选要报名的线索')
    return
  }
  const instId = currentInstitutionId()
  if (!instId) {
    message.warning('请先选择机构，再获取课程/老师/销售列表')
    return
  }
  try {
    const [courses, teachers, sales] = await Promise.all([
      getCoursesAllApi(instId),
      getTeachersApi(instId),
      getSalesApi(instId),
    ])
    courseOptions.value = courses
    teacherOptions.value = teachers
    enrollSalesOptions.value = sales
  } catch {
    return
  }
  if (courseOptions.value.length === 0) {
    message.warning('本机构暂无启用状态的课程，请先维护课程')
    return
  }
  if (teacherOptions.value.length === 0) {
    message.warning('本机构暂无启用状态的老师')
    return
  }
  if (enrollSalesOptions.value.length === 0) {
    message.warning('本机构暂无启用状态的销售')
    return
  }
  const onlyOne = selected.length === 1 ? selected[0] : null
  const matchedCourse = onlyOne
    ? courseOptions.value.find((c) => c.name === onlyOne.intent_course)
    : undefined
  Object.assign(enrollForm, emptyEnrollForm, {
    pay_time: dayjs(),
    pay_method: payMethodOptions.value[0]?.item_key,
    channel: onlyOne?.source,
    sign_sales_id: auth.user?.role === 'sales' ? auth.user.id : undefined,
    course_id: matchedCourse?.id,
  })
  enrollModalOpen.value = true
  enrollFormRef.value?.clearValidate()
}

async function onEnrollSubmit() {
  try {
    await enrollFormRef.value?.validate()
  } catch {
    return
  }
  enrollSubmitting.value = true
  try {
    const result = await enrollLeadsApi(mainSelectedRowKeys.value, {
      course_id: enrollForm.course_id as number,
      teacher_id: enrollForm.teacher_id as number,
      pay_amount: enrollForm.pay_amount,
      pay_method: enrollForm.pay_method as string,
      sign_sales_id: enrollForm.sign_sales_id as number,
      channel: enrollForm.channel as string,
      pay_time: enrollForm.pay_time ? enrollForm.pay_time.format('YYYY-MM-DD HH:mm:ss') : undefined,
    })
    message.success(`已为 ${result.created} 条线索完成报名`)
    enrollModalOpen.value = false
    mainSelectedRowKeys.value = []
    load()
  } catch {
    // 拦截器已提示
  } finally {
    enrollSubmitting.value = false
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

async function loadAssign() {
  assignLoading.value = true
  try {
    const data = await getLeadsApi({
      page: assignPage.value,
      pageSize: assignPageSize.value,
      unassigned: 1,
      institution_id: institutionFilter.value,
    })
    assignList.value = data.list
    assignTotal.value = data.total
    const ids = new Set(data.list.map((item) => item.id))
    selectedRowKeys.value = selectedRowKeys.value.filter((key) => ids.has(key))
  } catch {
    // 拦截器已提示
  } finally {
    assignLoading.value = false
  }
}

function enterAssignMode() {
  mode.value = 'assign'
  assignPage.value = 1
  selectedRowKeys.value = []
  loadAssign()
}

function onAssignSearch() {
  assignPage.value = 1
  loadAssign()
}

function onAssignTableChange(pag: { current?: number; pageSize?: number }) {
  assignPage.value = pag.current || 1
  assignPageSize.value = pag.pageSize || 10
  loadAssign()
}

const assignModalOpen = ref(false)
const assignSubmitting = ref(false)
const salesOptions = ref<{ id: number; name: string; phone: string }[]>([])
const assignOwnerId = ref<number | undefined>()

async function openAssign() {
  assignOwnerId.value = undefined
  if (isSuper.value && !institutionFilter.value) {
    message.warning('请先选择机构，再获取分配人列表')
    return
  }
  try {
    salesOptions.value = await getSalesApi(institutionFilter.value)
    console.log("分配人列表:",salesOptions.value)
  } catch {
    return
  }
  if (salesOptions.value.length === 0) {
    message.warning('本机构暂无启用状态的销售')
    return
  }
  assignModalOpen.value = true
}

async function onAssignSubmit() {
  if (!assignOwnerId.value) {
    message.warning('请选择分配人')
    return
  }
  assignSubmitting.value = true
  try {
    const result = await assignLeadsApi(selectedRowKeys.value, assignOwnerId.value)
    message.success(result.updated > 0 ? `已分配 ${result.updated} 条线索` : '没有可分配的线索')
    assignModalOpen.value = false
    if (assignList.value.length === selectedRowKeys.value.length && assignPage.value > 1) {
      assignPage.value -= 1
    }
    selectedRowKeys.value = []
    loadAssign()
  } catch {
    // 拦截器已提示
  } finally {
    assignSubmitting.value = false
  }
}

const formRef = ref<FormInstance>()
const modalOpen = ref(false)
const submitting = ref(false)
const editingId = ref<number | null>(null)

const emptyForm = {
  name: '',
  phone: '',
  source: undefined as string | undefined,
  status: 'pending',
  intent_course: '',
  remark: '',
  institution_id: undefined as number | undefined,
}
const form = reactive({ ...emptyForm })
const rules: Record<string, Rule[]> = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  phone: [{ required: true, message: '请输入联系电话', trigger: 'blur' }],
  source: [{ required: true, message: '请选择来源', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { ...emptyForm, source: sourceOptions.value[0]?.item_key })
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: Lead) {
  editingId.value = record.id
  Object.assign(form, {
    name: record.name,
    phone: record.phone,
    source: record.source,
    status: record.status,
    intent_course: record.intent_course || '',
    remark: record.remark || '',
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
    const payload = {
      name: form.name,
      phone: form.phone,
      source: form.source as string,
      status: form.status,
      intent_course: form.intent_course,
      remark: form.remark,
      institution_id: isSuper.value ? form.institution_id : undefined,
    }
    if (editingId.value) {
      await updateLeadApi(editingId.value, payload)
      message.success('更新成功')
    } else {
      await createLeadApi(payload)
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

async function onDelete(record: Lead) {
  try {
    await deleteLeadApi(record.id)
    message.success('删除成功')
    load()
  } catch {
    // 拦截器已提示
  }
}

onMounted(async () => {
  const dict = await getDictGroupedApi()
  sourceOptions.value = dict.lead_source || []
  statusOptions.value = dict.lead_status || []
  payMethodOptions.value = dict.pay_method || []
  sourceMap.value = Object.fromEntries(sourceOptions.value.map((s) => [s.item_key, s.item_value]))
  statusMap.value = Object.fromEntries(statusOptions.value.map((s) => [s.item_key, s.item_value]))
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
.assign-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}
.assign-back {
  font-weight: 400;
  font-size: 13px;
}
.assign-tip {
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
}
.enroll-tip {
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
  margin-bottom: 16px;
}
</style>
