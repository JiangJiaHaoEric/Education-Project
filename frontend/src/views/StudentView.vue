<template>
  <a-card>
    <div class="toolbar">
      <a-space wrap>
        <a-input-search
          v-model:value="keyword"
          placeholder="搜索姓名 / 家长电话"
          allow-clear
          style="width: 220px"
          @search="onSearch"
        />
        <a-select v-model:value="courseFilter" placeholder="课程" allow-clear style="width: 150px" @change="onSearch">
          <a-select-option v-for="c in courseOptions" :key="c.id" :value="c.id">{{ c.name }}</a-select-option>
        </a-select>
        <a-select v-model:value="teacherFilter" placeholder="指定老师" allow-clear style="width: 140px" @change="onSearch">
          <a-select-option v-for="t in teacherOptions" :key="t.id" :value="t.id">{{ t.name }}</a-select-option>
        </a-select>
        <a-select v-model:value="statusFilter" placeholder="状态" allow-clear style="width: 110px" @change="onSearch">
          <a-select-option value="studying">在读</a-select-option>
          <a-select-option value="paused">停课</a-select-option>
          <a-select-option value="graduated">结业</a-select-option>
        </a-select>
        <a-select
          v-if="isSuper"
          v-model:value="institutionFilter"
          placeholder="机构"
          allow-clear
          style="width: 180px"
          @change="onInstitutionChange"
        >
          <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
        </a-select>
      </a-space>
      <a-space>
        <a-button v-if="canSchedule" @click="router.push('/schedules')">
          <template #icon><CalendarOutlined /></template>
          排课
        </a-button>
        <a-button v-if="canManage" type="primary" @click="openCreate">
          <template #icon><PlusOutlined /></template>
          新增学员
        </a-button>
      </a-space>
    </div>

    <a-table
      row-key="id"
      :loading="loading"
      :columns="columns"
      :data-source="list"
      :pagination="pagination"
      @change="onTableChange"
    >
      <template #expandedRowRender="{ record }">
        <div class="enroll-box">
          <a-table
            size="small"
            row-key="id"
            :columns="enrollColumns"
            :data-source="record.enrollments"
            :pagination="false"
          >
            <template #bodyCell="{ column, record: e }">
              <template v-if="column.key === 'status'">
                <a-tag :color="statusColor(e.status)">{{ e.status }}</a-tag>
              </template>
              <template v-else-if="column.key === 'pay_method'">
                {{ payMethodMap[e.pay_method] || e.pay_method }}
              </template>
              <template v-else-if="column.key === 'action'">
                <a-space v-if="canEditRecord(record)">
                  <a @click="openEditEnroll(record, e)">编辑</a>
                  <a-popconfirm title="确定删除该报名记录？" @confirm="onDeleteEnroll(record, e)">
                    <a class="danger">删除</a>
                  </a-popconfirm>
                </a-space>
              </template>
            </template>
          </a-table>
          <a-button v-if="canEditRecord(record)" type="dashed" size="small" class="add-enroll" @click="openAddCourse(record)">
            + 添加报名
          </a-button>
        </div>
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'">
          <a-tag :color="statusColor(derivedStatus(record))">{{ derivedStatus(record) }}</a-tag>
        </template>
        <template v-else-if="column.key === 'course_count'">
          {{ record.enrollments.length }} 门
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space v-if="canEditRecord(record) || canDeleteRecord(record)">
            <a v-if="canEditRecord(record)" @click="openEdit(record)">编辑</a>
            <a-popconfirm
              v-if="canDeleteRecord(record)"
              title="删除后学员及其报名记录将不可见，确定删除？"
              @confirm="onDelete(record)"
            >
              <a class="danger">删除</a>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="studentModalOpen"
      :title="studentEditingId ? '编辑学员' : '新增学员'"
      :confirm-loading="submitting"
      @ok="onStudentSubmit"
    >
      <a-form ref="studentFormRef" :model="studentForm" :rules="studentRules" layout="vertical">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="学员姓名" name="name">
              <a-input v-model:value="studentForm.name" placeholder="学员姓名" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="家长电话" name="parent_phone">
              <a-input v-model:value="studentForm.parent_phone" placeholder="家长电话" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="指定老师" name="teacher_id">
              <a-select v-model:value="studentForm.teacher_id" placeholder="请选择老师">
                <a-select-option v-for="t in teacherOptions" :key="t.id" :value="t.id">{{ t.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col v-if="isSuper" :span="12">
            <a-form-item label="所属机构" name="institution_id">
              <a-select v-model:value="studentForm.institution_id" placeholder="请选择机构" @change="onInstitutionChange">
                <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <template v-if="!studentEditingId">
            <a-col :span="12">
              <a-form-item label="报名课程" name="course_name">
                <a-input v-model:value="studentForm.course_name" placeholder="请输入课程名称" />
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="缴费金额" name="pay_amount">
                <a-input-number v-model:value="studentForm.pay_amount" :min="0" :precision="2" style="width: 100%" />
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="缴费方式" name="pay_method">
                <a-select v-model:value="studentForm.pay_method" placeholder="请选择">
                  <a-select-option v-for="m in payMethodOptions" :key="m.item_key" :value="m.item_key">
                    {{ m.item_value }}
                  </a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="缴费时间" name="pay_time">
                <a-date-picker v-model:value="studentForm.pay_time" show-time format="YYYY-MM-DD HH:mm:ss" style="width: 100%" />
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="报名状态" name="status">
                <a-select v-model:value="studentForm.status">
                  <a-select-option value="studying">在读</a-select-option>
                  <a-select-option value="paused">停课</a-select-option>
                  <a-select-option value="graduated">结业</a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
          </template>
          <a-col :span="24">
            <a-form-item label="备注" name="remark">
              <a-textarea v-model:value="studentForm.remark" :rows="2" placeholder="选填" />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>

    <a-modal
      v-model:open="enrollModalOpen"
      :title="enrollEditingId ? '编辑报名' : '添加报名'"
      :confirm-loading="submitting"
      @ok="onEnrollSubmit"
    >
      <a-form ref="enrollFormRef" :model="enrollForm" :rules="enrollRules" layout="vertical">
        <a-form-item v-if="!enrollEditingId" label="课程" name="course_name">
          <a-input v-model:value="enrollForm.course_name" placeholder="请输入课程名称" />
        </a-form-item>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="报名状态" name="status">
              <a-select v-model:value="enrollForm.status">
                <a-select-option value="studying">在读</a-select-option>
                <a-select-option value="paused">停课</a-select-option>
                <a-select-option value="graduated">结业</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="缴费金额" name="pay_amount">
              <a-input-number v-model:value="enrollForm.pay_amount" :min="0" :precision="2" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="缴费方式" name="pay_method">
              <a-select v-model:value="enrollForm.pay_method" placeholder="请选择">
                <a-select-option v-for="m in payMethodOptions" :key="m.item_key" :value="m.item_key">
                  {{ m.item_value }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="缴费时间" name="pay_time">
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
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import dayjs, { type Dayjs } from 'dayjs'
import { CalendarOutlined, PlusOutlined } from '@ant-design/icons-vue'
import {
  addStudentCourseApi,
  createStudentApi,
  deleteStudentApi,
  deleteStudentCourseApi,
  getStudentsApi,
  updateStudentApi,
  updateStudentCourseApi,
} from '@/api/students'
import { getCoursesAllApi } from '@/api/courses'
import { getTeachersApi } from '@/api/users'
import { getDictGroupedApi } from '@/api/dict'
import { getInstitutionsAllApi } from '@/api/institutions'
import { useAuthStore } from '@/stores/auth'
import type { DictOption, Enrollment, Student } from '@/types'

const payMethodMap: Record<string, string> = {
  cash: '现金',
  wechat: '微信',
  alipay: '支付宝',
  card: '刷卡',
}

function statusColor(status: string) {
  if (status === '在读') return 'green'
  if (status === '结业') return 'blue'
  if (status === '停课') return 'orange'
  return 'default'
}

function derivedStatus(student: Student) {
  const enrollments = student.enrollments || []
  if (enrollments.length === 0) return '未报名'
  if (enrollments.some((e) => e.status === '在读')) return '在读'
  if (enrollments.every((e) => e.status === '结业')) return '结业'
  return '停课'
}

const columns = [
  { title: '姓名', dataIndex: 'name', key: 'name', width: 110 },
  { title: '家长电话', dataIndex: 'parent_phone', key: 'parent_phone', width: 130 },
  { title: '指定老师', dataIndex: 'teacher_name', key: 'teacher_name', width: 110 },
  { title: '报名课程', key: 'course_count', width: 90 },
  { title: '状态', key: 'status', width: 90 },
  { title: '建档销售', dataIndex: 'created_by_name', key: 'created_by_name', width: 110 },
  { title: '备注', dataIndex: 'remark', key: 'remark', ellipsis: true },
  { title: '操作', key: 'action', width: 120 },
]

const enrollColumns = [
  { title: '课程', dataIndex: 'course_name', key: 'course_name' },
  { title: '课程代码', dataIndex: 'course_code', key: 'course_code', width: 110 },
  { title: '状态', key: 'status', width: 80 },
  { title: '缴费金额', dataIndex: 'pay_amount', key: 'pay_amount', width: 110 },
  { title: '缴费方式', key: 'pay_method', width: 100 },
  { title: '缴费时间', dataIndex: 'pay_time', key: 'pay_time', width: 170 },
  { title: '操作', key: 'action', width: 120 },
]

const auth = useAuthStore()
const router = useRouter()
const isSuper = computed(() => auth.user?.role === 'super_admin')
const canManage = computed(() => auth.can('students', 'create'))
const canEditStudent = computed(() => auth.can('students', 'edit'))
const canDeleteStudent = computed(() => auth.can('students', 'delete'))
const canEditRecord = (record: Student) =>
  auth.user?.role !== 'sales' ? canEditStudent.value : record.created_by === auth.user?.id
const canDeleteRecord = (record: Student) =>
  auth.user?.role !== 'sales' ? canDeleteStudent.value : record.created_by === auth.user?.id
const canSchedule = computed(
  () =>
    auth.user &&
    (auth.user.role === 'super_admin' || auth.user.role === 'principal' || auth.user.role === 'teacher'),
)

const loading = ref(false)
const list = ref<Student[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')
const courseFilter = ref<number | undefined>()
const teacherFilter = ref<number | undefined>()
const statusFilter = ref<string | undefined>()
const institutionFilter = ref<number | undefined>()
const institutions = ref<{ id: number; name: string }[]>([])
const courseOptions = ref<{ id: number; name: string }[]>([])
const teacherOptions = ref<{ id: number; name: string }[]>([])
const payMethodOptions = ref<DictOption[]>([])

function currentInstitutionId(): number | undefined {
  return isSuper.value ? institutionFilter.value : auth.user?.institution_id || undefined
}

const pagination = computed(() => ({
  current: page.value,
  pageSize: pageSize.value,
  total: total.value,
  showSizeChanger: true,
  showTotal: (t: number) => `共 ${t} 条`,
}))

async function loadOptions() {
  const instId = currentInstitutionId()
  if (!instId) {
    courseOptions.value = []
    teacherOptions.value = []
    return
  }
  const [courses, teachers] = await Promise.all([
    getCoursesAllApi(instId),
    getTeachersApi(instId),
  ])
  courseOptions.value = courses
  teacherOptions.value = teachers
}

async function load() {
  loading.value = true
  try {
    const data = await getStudentsApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      course_id: courseFilter.value,
      teacher_id: teacherFilter.value,
      status: statusFilter.value || undefined,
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

function onInstitutionChange() {
  page.value = 1
  loadOptions()
  load()
}

function onTableChange(pag: { current?: number; pageSize?: number }) {
  page.value = pag.current || 1
  pageSize.value = pag.pageSize || 10
  load()
}

const studentFormRef = ref<FormInstance>()
const studentModalOpen = ref(false)
const submitting = ref(false)
const studentEditingId = ref<number | null>(null)

const emptyStudentForm = {
  name: '',
  parent_phone: '',
  teacher_id: undefined as number | undefined,
  course_name: '',
  pay_amount: 0,
  pay_method: undefined as string | undefined,
  pay_time: dayjs() as Dayjs | null,
  status: 'studying',
  remark: '',
  institution_id: undefined as number | undefined,
}
const studentForm = reactive({ ...emptyStudentForm })
const studentRules: Record<string, Rule[]> = {
  name: [{ required: true, message: '请输入学员姓名', trigger: 'blur' }],
  parent_phone: [{ required: true, message: '请输入家长电话', trigger: 'blur' }],
  teacher_id: [{ required: true, message: '请选择指定老师', trigger: 'change' }],
  course_name: [{ required: true, message: '请输入报名课程', trigger: 'blur' }],
  pay_method: [{ required: true, message: '请选择缴费方式', trigger: 'change' }],
}

function openCreate() {
  studentEditingId.value = null
  Object.assign(studentForm, emptyStudentForm, {
    pay_time: dayjs(),
    institution_id: institutionFilter.value,
    pay_method: payMethodOptions.value[0]?.item_key,
  })
  studentModalOpen.value = true
  studentFormRef.value?.clearValidate()
}

function openEdit(record: Student) {
  studentEditingId.value = record.id
  Object.assign(studentForm, {
    name: record.name,
    parent_phone: record.parent_phone,
    teacher_id: record.teacher_id,
    course_name: '',
    pay_amount: 0,
    pay_method: undefined,
    pay_time: dayjs(),
    status: 'studying',
    remark: record.remark || '',
    institution_id: record.institution_id,
  })
  studentModalOpen.value = true
  studentFormRef.value?.clearValidate()
}

async function onStudentSubmit() {
  try {
    await studentFormRef.value?.validate()
  } catch {
    return
  }
  submitting.value = true
  try {
    if (studentEditingId.value) {
      await updateStudentApi(studentEditingId.value, {
        name: studentForm.name,
        parent_phone: studentForm.parent_phone,
        teacher_id: studentForm.teacher_id as number,
        remark: studentForm.remark,
      })
      message.success('更新成功')
    } else {
      const matchedCourse = courseOptions.value.find((c) => c.name === studentForm.course_name.trim())
      if (!matchedCourse) {
        message.error('课程不存在，请检查课程名称')
        return
      }
      await createStudentApi({
        name: studentForm.name,
        parent_phone: studentForm.parent_phone,
        teacher_id: studentForm.teacher_id as number,
        course_id: matchedCourse.id,
        pay_amount: studentForm.pay_amount,
        pay_method: studentForm.pay_method as string,
        pay_time: studentForm.pay_time ? studentForm.pay_time.format('YYYY-MM-DD HH:mm:ss') : undefined,
        status: studentForm.status,
        remark: studentForm.remark,
        institution_id: isSuper.value ? studentForm.institution_id : undefined,
      })
      message.success('建档成功')
    }
    studentModalOpen.value = false
    load()
  } catch {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onDelete(record: Student) {
  try {
    await deleteStudentApi(record.id)
    message.success('删除成功')
    load()
  } catch {
    // 拦截器已提示
  }
}

const enrollFormRef = ref<FormInstance>()
const enrollModalOpen = ref(false)
const enrollEditingId = ref<number | null>(null)
const enrollStudentId = ref<number | null>(null)

const emptyEnrollForm = {
  course_name: '',
  course_id: undefined as number | undefined,
  status: 'studying',
  pay_amount: 0,
  pay_method: undefined as string | undefined,
  pay_time: dayjs() as Dayjs | null,
}
const enrollForm = reactive({ ...emptyEnrollForm })
const enrollRules: Record<string, Rule[]> = {
  course_name: [{ required: true, message: '请输入课程名称', trigger: 'blur' }],
  pay_method: [{ required: true, message: '请选择缴费方式', trigger: 'change' }],
}

function openAddCourse(record: Student) {
  enrollEditingId.value = null
  enrollStudentId.value = record.id
  Object.assign(enrollForm, emptyEnrollForm, {
    pay_time: dayjs(),
    pay_method: payMethodOptions.value[0]?.item_key,
  })
  enrollModalOpen.value = true
  enrollFormRef.value?.clearValidate()
}

function openEditEnroll(record: Student, enroll: Enrollment) {
  enrollEditingId.value = enroll.id
  enrollStudentId.value = record.id
  Object.assign(enrollForm, {
    course_id: enroll.course_id,
    course_name: enroll.course_name || '',
    status: enroll.status === '在读' ? 'studying' : enroll.status === '停课' ? 'paused' : 'graduated',
    pay_amount: enroll.pay_amount,
    pay_method: enroll.pay_method,
    pay_time: dayjs(enroll.pay_time),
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
  if (!enrollStudentId.value) return
  submitting.value = true
  try {
    if (!enrollEditingId.value) {
      const matchedCourse = courseOptions.value.find((c) => c.name === enrollForm.course_name.trim())
      if (!matchedCourse) {
        message.error('课程不存在，请检查课程名称')
        return
      }
      enrollForm.course_id = matchedCourse.id
    }
    const payload = {
      course_id: enrollForm.course_id,
      status: enrollForm.status,
      pay_amount: enrollForm.pay_amount,
      pay_method: enrollForm.pay_method as string,
      pay_time: enrollForm.pay_time ? enrollForm.pay_time.format('YYYY-MM-DD HH:mm:ss') : undefined,
    }
    if (enrollEditingId.value) {
      await updateStudentCourseApi(enrollStudentId.value, enrollEditingId.value, payload)
      message.success('更新成功')
    } else {
      await addStudentCourseApi(enrollStudentId.value, payload)
      message.success('报名成功')
    }
    enrollModalOpen.value = false
    load()
  } catch {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onDeleteEnroll(record: Student, enroll: Enrollment) {
  try {
    await deleteStudentCourseApi(record.id, enroll.id)
    message.success('删除成功')
    load()
  } catch {
    // 拦截器已提示
  }
}

onMounted(async () => {
  const dict = await getDictGroupedApi()
  payMethodOptions.value = dict.pay_method || []
  if (isSuper.value) {
    institutions.value = await getInstitutionsAllApi()
    if (institutions.value.length > 0) {
      institutionFilter.value = institutions.value[0].id
    }
  }
  await loadOptions()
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
.enroll-box {
  padding: 4px 24px;
}
.add-enroll {
  margin-top: 8px;
}
.danger {
  color: #ff4d4f;
}
</style>
