<template>
  <a-card :loading="loading">
    <div class="sc-header">
      <div class="sc-header-left">
        <a-button type="text" @click="router.push('/students')">
          <template #icon><ArrowLeftOutlined /></template>
          学员管理
        </a-button>
        <span class="sc-title">周一</span>
      </div>
      <a-select
        v-if="isSuper"
        v-model:value="institutionFilter"
        placeholder="选择机构"
        allow-clear
        style="width: 200px"
        @change="loadAll"
      >
        <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
      </a-select>
    </div>

    <template v-if="institutionReady">
      <div class="sc-grid">
        <div class="sc-grid-row sc-grid-head">
          <div class="sc-corner">时段</div>
          <div v-for="d in days" :key="d.value" class="sc-day">
            <span class="sc-day-chip" :class="{ 'is-today': d.value === todayWeekday }">{{ d.label }}</span>
          </div>
        </div>
        <div v-for="slot in slots" :key="slot.key" class="sc-grid-row">
          <div class="sc-corner">{{ slot.label }}</div>
          <div
            v-for="d in days"
            :key="d.value"
            class="sc-cell"
            :class="cellClass(d.value, slot)"
          >
            <template v-if="slot.days.includes(d.value)">
              <button
                v-for="s in schedulesAt(d.value, slot.start)"
                :key="s.id"
                type="button"
                class="sc-block"
                :class="courseClass(s.course_id)"
                @click="openDetail(s)"
              >
                <span class="sc-block-top">
                  <span class="sc-block-teacher">{{ s.teacher_name }}</span>
                  <span class="sc-block-count">{{ s.students.length }}/{{ s.capacity }}</span>
                </span>
                <span class="sc-block-course">{{ s.course_name }}</span>
              </button>
              <button
                v-if="
                  schedulesAt(d.value, slot.start).length === 0 &&
                  auth.can('schedules', 'create')
                "
                type="button"
                class="sc-plus"
                :aria-label="`新建班次 ${d.label} ${slot.label}`"
                @click="openCreate(d.value, slot)"
              >
                <PlusOutlined />
              </button>
            </template>
          </div>
        </div>
      </div>
    </template>
    <a-empty v-else-if="isSuper && !institutionFilter" description="请先选择机构" />
    <a-empty v-else-if="!loading" description="暂无排课数据" />

    <a-modal v-model:open="detailOpen" :title="detailTitle" :footer="null" width="520px">
      <template v-if="current">
        <div class="sc-chips">
          <a-tag color="blue"><UserOutlined /> {{ current.teacher_name }}</a-tag>
          <a-tag color="purple"><HomeOutlined /> {{ current.room_name }}</a-tag>
          <a-tag><BookOutlined /> {{ current.course_name }}</a-tag>
        </div>
        <div class="sc-cap-row">
          <span class="sc-cap-label">学员</span>
          <span class="sc-cap-count">{{ current.students.length }} / {{ current.capacity }}</span>
        </div>
        <div class="sc-progress">
          <div
            class="sc-progress-bar"
            :class="courseClass(current.course_id)"
            :style="{ width: capacityPercent + '%' }"
          ></div>
        </div>
        <div class="sc-student-list">
          <div v-if="current.students.length === 0" class="sc-empty">还没有学员，点击下方“添加学员”</div>
          <div v-for="st in current.students" :key="st.id" class="sc-student">
            <span class="sc-avatar" :class="courseClass(current.course_id)">{{ st.name.charAt(0) }}</span>
            <span class="sc-student-name">{{ st.name }}</span>
            <a-popconfirm
              v-if="auth.can('schedules', 'edit')"
              title="确定将该学员移出班次？"
              @confirm="onRemoveStudent(st)"
            >
              <a-button type="text" size="small" class="sc-remove" danger>移除</a-button>
            </a-popconfirm>
          </div>
        </div>
        <div class="sc-modal-foot">
          <a-popconfirm
            v-if="auth.can('schedules', 'delete')"
            title="确定删除该班次？删除后学员将不再排课"
            @confirm="onDeleteSchedule"
          >
            <a-button danger :loading="deleting">删除班次</a-button>
          </a-popconfirm>
          <a-button @click="openLessons">
            <template #icon><CalendarOutlined /></template>
            考勤记录
          </a-button>
          <a-button
            v-if="auth.can('schedules', 'edit')"
            type="primary"
            :disabled="current.students.length >= current.capacity"
            @click="openAddStudent"
          >
            <template #icon><PlusOutlined /></template>
            添加学员
          </a-button>
        </div>
      </template>
    </a-modal>

    <a-modal v-model:open="lessonsOpen" :title="`考勤记录 · ${current?.course_name ?? ''}`" :footer="null" width="640px">
      <div class="sc-lesson-toolbar">
        <a-button v-if="auth.can('lessons', 'create')" type="primary" @click="openCreateLesson(1)">
          <template #icon><PlusOutlined /></template>
          记考勤
        </a-button>
        <a-button v-if="auth.can('lessons', 'create')" @click="openCreateLesson(0)">
          <template #icon><PauseCircleOutlined /></template>
          临时停课
        </a-button>
      </div>
      <a-empty v-if="!lessonLoading && lessons.length === 0" description="还没有上课记录" />
      <div v-else class="sc-lesson-list">
        <div
          v-for="l in lessons"
          :key="l.id"
          class="sc-lesson-item"
          @click="auth.can('lessons', 'edit') ? openLessonEditor(l.id) : undefined"
        >
          <div class="sc-lesson-main">
            <span class="sc-lesson-date">{{ formatDate(l.lesson_date) }}</span>
            <a-tag :color="l.status === 0 ? 'orange' : 'green'">{{ l.status === 0 ? '停课' : '已上课' }}</a-tag>
            <span class="sc-lesson-meta">
              {{ l.start_time }}–{{ l.end_time }} · {{ l.teacher_name || '未填老师' }} · {{ l.room_name || '未填教室' }}
            </span>
          </div>
          <div class="sc-lesson-sub">
            <span v-if="l.status === 1" class="sc-lesson-count">
              出勤 {{ l.present_count ?? 0 }}/{{ l.student_count ?? 0 }}
            </span>
            <span v-if="l.remark" class="sc-lesson-remark">{{ l.remark }}</span>
          </div>
          <a-popconfirm
            v-if="auth.can('lessons', 'delete')"
            title="确定删除这条上课记录？"
            @confirm="onDeleteLesson(l)"
          >
            <a-button type="text" size="small" danger @click.stop>删除</a-button>
          </a-popconfirm>
        </div>
      </div>
    </a-modal>

    <a-modal
      v-model:open="lessonCreateOpen"
      :title="lessonCreateStatus === 0 ? '临时停课' : '记考勤'"
      :confirm-loading="lessonCreateSaving"
      @ok="onCreateLesson"
    >
      <a-form layout="vertical">
        <a-form-item label="上课日期">
          <a-date-picker v-model:value="lessonCreateDate" value-format="YYYY-MM-DD" style="width: 100%" placeholder="选择日期" />
        </a-form-item>
        <a-form-item label="类型">
          <a-radio-group v-model:value="lessonCreateStatus">
            <a-radio :value="1">正常上课（记录考勤）</a-radio>
            <a-radio :value="0">临时停课</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item label="备注（可选）">
          <a-input v-model:value="lessonCreateRemark" placeholder="如：孙老师请假，王老师代课 / 本周停课一次" allow-clear />
        </a-form-item>
      </a-form>
    </a-modal>

    <a-modal
      v-model:open="lessonEditOpen"
      :title="`考勤编辑 · ${formatDate(lessonEdit.lesson_date)}`"
      :confirm-loading="lessonEditSaving"
      width="640px"
      @ok="onSaveLesson"
    >
      <template v-if="lessonEdit.id">
        <div class="sc-slot-tip">时间：{{ lessonEditTimeLabel }}</div>
        <a-form layout="vertical">
          <a-form-item label="类型">
            <a-radio-group v-model:value="lessonEdit.status">
              <a-radio :value="1">正常上课</a-radio>
              <a-radio :value="0">临时停课</a-radio>
            </a-radio-group>
          </a-form-item>
          <div class="sc-edit-grid">
            <a-form-item label="实际老师">
              <a-input v-model:value="lessonEdit.teacher_name" placeholder="默认取班次老师，可修改" allow-clear />
            </a-form-item>
            <a-form-item label="实际教室">
              <a-input v-model:value="lessonEdit.room_name" placeholder="默认取班次教室，可修改" allow-clear />
            </a-form-item>
          </div>
          <a-form-item label="备注">
            <a-input v-model:value="lessonEdit.remark" allow-clear />
          </a-form-item>
        </a-form>
        <template v-if="lessonEdit.status === 1">
          <div class="sc-cap-row">
            <span class="sc-cap-label">学员考勤</span>
            <span class="sc-cap-count">{{ presentCount }} 出勤 / {{ lessonStudents.length }} 人</span>
          </div>
          <div class="sc-student-list sc-att-list">
            <div v-if="lessonStudents.length === 0" class="sc-empty">该班次当前没有学员</div>
            <div v-for="st in lessonStudents" :key="st.id" class="sc-student">
              <span class="sc-avatar" :class="courseClass(current?.course_id ?? 0)">{{ st.name.charAt(0) }}</span>
              <span class="sc-student-name">{{ st.name }}</span>
              <a-select v-model:value="st.status" style="width: 100px" size="small">
                <a-select-option value="present">出勤</a-select-option>
                <a-select-option value="absent">请假</a-select-option>
              </a-select>
            </div>
          </div>
        </template>
        <div v-else class="sc-hint">
          已标记为临时停课，不计考勤。如需恢复，改为“正常上课”保存即可（会自动带出当前班次学员）。
        </div>
      </template>
    </a-modal>

    <a-modal
      v-model:open="addModalOpen"
      title="添加学员"
      :confirm-loading="addSubmitting"
      @ok="onAddStudent"
    >
      <a-select
        v-model:value="selectedStudentId"
        show-search
        :filter-option="false"
        placeholder="输入学员姓名搜索"
        style="width: 100%"
        @search="searchStudents"
      >
        <a-select-option v-for="opt in studentOptions" :key="opt.value" :value="opt.value" :disabled="opt.disabled">
          {{ opt.label }}{{ opt.disabled ? '（时段冲突）' : '' }}
        </a-select-option>
      </a-select>
      <div class="sc-hint">每班最多 {{ current?.capacity ?? 8 }} 人，标“时段冲突”的学员该时段已有课。</div>
    </a-modal>

    <a-modal
      v-model:open="createOpen"
      title="新建班次"
      :confirm-loading="createSubmitting"
      @ok="onCreate"
    >
      <div class="sc-slot-tip">时段：{{ createDayLabel }} {{ createSlotLabel }}</div>
      <a-form layout="vertical">
        <a-form-item label="老师">
          <a-input v-model:value="createForm.teacher_name" placeholder="填写老师姓名（可不填）" allow-clear />
        </a-form-item>
        <a-form-item label="教室">
          <a-select v-model:value="createForm.room_id" placeholder="请选择教室">
            <a-select-option
              v-for="r in classrooms"
              :key="r.id"
              :value="r.id"
              :disabled="roomBusy(r.id)"
            >
              {{ r.name }}{{ roomBusy(r.id) ? '（已占用）' : '' }}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="课程">
          <a-select v-model:value="createForm.course_id" placeholder="请选择课程">
            <a-select-option v-for="c in courseOptions" :key="c.id" :value="c.id">{{ c.name }}</a-select-option>
          </a-select>
        </a-form-item>
      </a-form>
      <div class="sc-hint">创建后点击班次即可添加学员。</div>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  BookOutlined,
  CalendarOutlined,
  HomeOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import {
  addScheduleStudentApi,
  createScheduleApi,
  deleteScheduleApi,
  getSchedulesApi,
  removeScheduleStudentApi,
} from '@/api/schedules'
import { getClassroomsApi } from '@/api/classrooms'
import { getCoursesAllApi } from '@/api/courses'
import {
  createLessonApi,
  deleteLessonApi,
  getLessonApi,
  getLessonsApi,
  saveLessonAttendanceApi,
  updateLessonApi,
} from '@/api/lessons'
import { getStudentsApi } from '@/api/students'
import { getInstitutionsAllApi } from '@/api/institutions'
import { useAuthStore } from '@/stores/auth'
import type { Classroom, Course, Lesson, LessonStudent, Schedule, ScheduleStudent } from '@/types'

interface SlotDef {
  key: string
  label: string
  start: string
  end: string
  days: number[]
}

const days = [
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' },
  { value: 7, label: '周日' },
]

const slots: SlotDef[] = [
  { key: '09:00', label: '09:00 – 10:30', start: '09:00', end: '10:30', days: [6, 7] },
  { key: '10:30', label: '10:30 – 12:00', start: '10:30', end: '12:00', days: [6, 7] },
  { key: '13:30', label: '13:30 – 15:00', start: '13:30', end: '15:00', days: [6, 7] },
  { key: '15:30', label: '15:30 – 17:00', start: '15:30', end: '17:00', days: [6, 7] },
  { key: '16:30', label: '16:30 – 18:00', start: '16:30', end: '18:00', days: [1, 2, 3, 4, 5] },
  { key: '18:30', label: '18:30 – 20:00', start: '18:30', end: '20:00', days: [1, 2, 3, 4, 5] },
]

const COURSE_COLORS = ['sc-course-0', 'sc-course-1', 'sc-course-2', 'sc-course-3', 'sc-course-4']

const auth = useAuthStore()
const router = useRouter()
const isSuper = computed(() => auth.user?.role === 'super_admin')
const institutionFilter = ref<number | undefined>(isSuper.value ? undefined : (auth.user?.institution_id ?? undefined))
const institutionId = computed(() =>
  isSuper.value ? institutionFilter.value : auth.user?.institution_id ?? undefined,
)
const institutionReady = computed(() => !!institutionId.value)
const todayWeekday = ((new Date().getDay() + 6) % 7) + 1

const loading = ref(false)
const schedules = ref<Schedule[]>([])
const institutions = ref<{ id: number; name: string }[]>([])
const classrooms = ref<Classroom[]>([])
const courseOptions = ref<Course[]>([])

function dayLabel(day: number) {
  return days.find((d) => d.value === day)?.label ?? ''
}

function schedulesAt(day: number, start: string) {
  return schedules.value.filter((s) => s.weekday === day && s.start_time === start)
}

function courseClass(courseId: number) {
  return COURSE_COLORS[courseId % COURSE_COLORS.length]
}

function cellClass(day: number, slot: SlotDef) {
  if (!slot.days.includes(day)) return 'sc-cell-disabled'
  return day === todayWeekday ? 'sc-cell-active is-today-day' : 'sc-cell-active'
}

async function loadSchedules() {
  const instId = institutionId.value
  if (!instId) {
    schedules.value = []
    return
  }
  const res = await getSchedulesApi(instId)
  schedules.value = res.list
}

async function loadAll() {
  const instId = institutionId.value
  if (!instId) {
    schedules.value = []
    classrooms.value = []
    courseOptions.value = []
    return
  }
  loading.value = true
  try {
    const [schedRes, rooms, courses] = await Promise.all([
      getSchedulesApi(instId),
      getClassroomsApi(instId),
      getCoursesAllApi(instId),
    ])
    schedules.value = schedRes.list
    classrooms.value = rooms
    courseOptions.value = courses
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

async function refreshAfterChange() {
  await loadSchedules()
  if (current.value) {
    current.value = schedules.value.find((s) => s.id === current.value?.id) || null
    if (!current.value) detailOpen.value = false
  }
}

const detailOpen = ref(false)
const current = ref<Schedule | null>(null)
const deleting = ref(false)
const detailTitle = computed(() =>
  current.value
    ? `${current.value.course_name}班 · ${dayLabel(current.value.weekday)} ${current.value.start_time}–${current.value.end_time}`
    : '',
)
const capacityPercent = computed(() =>
  current.value ? Math.round((current.value.students.length / current.value.capacity) * 100) : 0,
)

function openDetail(s: Schedule) {
  current.value = s
  detailOpen.value = true
}

async function onRemoveStudent(st: ScheduleStudent) {
  if (!current.value) return
  try {
    await removeScheduleStudentApi(current.value.id, st.id)
    message.success('移除成功')
    await refreshAfterChange()
  } catch {
    // 拦截器已提示
  }
}

async function onDeleteSchedule() {
  if (!current.value) return
  deleting.value = true
  try {
    await deleteScheduleApi(current.value.id)
    message.success('删除成功')
    detailOpen.value = false
    current.value = null
    await loadSchedules()
  } catch {
    // 拦截器已提示
  } finally {
    deleting.value = false
  }
}

const addModalOpen = ref(false)
const addSubmitting = ref(false)
const selectedStudentId = ref<number | undefined>()
const studentOptions = ref<{ value: number; label: string; disabled?: boolean }[]>([])

function openAddStudent() {
  selectedStudentId.value = undefined
  addModalOpen.value = true
  searchStudents('')
}

function busyStudentIds(day: number, start: string, end: string, excludeId: number) {
  const ids = new Set<number>()
  schedules.value.forEach((s) => {
    if (s.id === excludeId || s.weekday !== day) return
    if (s.start_time < end && s.end_time > start) {
      s.students.forEach((st) => ids.add(st.id))
    }
  })
  return ids
}

async function searchStudents(keyword: string) {
  const instId = institutionId.value
  if (!instId || !current.value) return
  try {
    const res = await getStudentsApi({
      page: 1,
      pageSize: 100,
      keyword: keyword.trim() || undefined,
      all_students: 1,
      institution_id: isSuper.value ? instId : undefined,
    })
    const busy = busyStudentIds(
      current.value.weekday,
      current.value.start_time,
      current.value.end_time,
      current.value.id,
    )
    studentOptions.value = res.list
      .filter((s) => !current.value?.students.some((x) => x.id === s.id))
      .map((s) => ({ value: s.id, label: s.name, disabled: busy.has(s.id) }))
  } catch {
    // 拦截器已提示
  }
}

async function onAddStudent() {
  if (!current.value || !selectedStudentId.value) {
    message.warning('请选择学员')
    return
  }
  addSubmitting.value = true
  try {
    await addScheduleStudentApi(current.value.id, selectedStudentId.value)
    message.success('添加成功')
    addModalOpen.value = false
    selectedStudentId.value = undefined
    await refreshAfterChange()
  } catch {
    // 拦截器已提示
  } finally {
    addSubmitting.value = false
  }
}

const createOpen = ref(false)
const createSubmitting = ref(false)
const createDay = ref(1)
const createSlot = ref<SlotDef>(slots[4])
const createDayLabel = computed(() => dayLabel(createDay.value))
const createSlotLabel = computed(() => createSlot.value.label)
const createForm = reactive({
  teacher_name: '',
  room_id: undefined as number | undefined,
  course_id: undefined as number | undefined,
})

function roomBusy(roomId: number) {
  return schedules.value.some(
    (s) =>
      s.weekday === createDay.value &&
      s.start_time < createSlot.value.end &&
      s.end_time > createSlot.value.start &&
      s.room_id === roomId,
  )
}

function openCreate(day: number, slot: SlotDef) {
  createDay.value = day
  createSlot.value = slot
  createForm.teacher_name = ''
  createForm.room_id = classrooms.value.find((r) => !roomBusy(r.id))?.id
  createForm.course_id = courseOptions.value[0]?.id
  createOpen.value = true
}

async function onCreate() {
  const instId = institutionId.value
  if (!instId) return
  if (!createForm.room_id || !createForm.course_id) {
    message.warning('请选择教室和课程')
    return
  }
  createSubmitting.value = true
  try {
    await createScheduleApi({
      institution_id: isSuper.value ? instId : undefined,
      teacher_name: createForm.teacher_name.trim() || undefined,
      room_id: createForm.room_id,
      course_id: createForm.course_id,
      weekday: createDay.value,
      start_time: createSlot.value.start,
      end_time: createSlot.value.end,
    })
    message.success('创建成功')
    createOpen.value = false
    await loadSchedules()
  } catch {
    // 拦截器已提示
  } finally {
    createSubmitting.value = false
  }
}

const lessonsOpen = ref(false)
const lessons = ref<Lesson[]>([])
const lessonLoading = ref(false)

const lessonCreateOpen = ref(false)
const lessonCreateSaving = ref(false)
const lessonCreateDate = ref<string>()
const lessonCreateStatus = ref<number>(1)
const lessonCreateRemark = ref('')

const lessonEditOpen = ref(false)
const lessonEditSaving = ref(false)
const lessonEdit = reactive({
  id: undefined as number | undefined,
  lesson_date: '',
  start_time: '',
  end_time: '',
  teacher_name: '',
  room_name: '',
  remark: '',
  status: 1,
})
const lessonStudents = ref<LessonStudent[]>([])

const lessonEditTimeLabel = computed(() => {
  if (!lessonEdit.lesson_date) return ''
  return `${formatDate(lessonEdit.lesson_date)} ${lessonEdit.start_time}–${lessonEdit.end_time}`
})
const presentCount = computed(() => lessonStudents.value.filter((s) => s.status === 'present').length)

function todayStr() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function formatDate(dateStr: string) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T00:00:00`)
  const wd = ((d.getDay() + 6) % 7) + 1
  return `${dateStr} ${dayLabel(wd)}`
}

async function loadLessons() {
  if (!current.value) return
  lessonLoading.value = true
  try {
    const res = await getLessonsApi({ schedule_id: current.value.id })
    lessons.value = res.list
  } catch {
    // 拦截器已提示
  } finally {
    lessonLoading.value = false
  }
}

function openLessons() {
  lessonsOpen.value = true
  loadLessons()
}

function openCreateLesson(status: number) {
  lessonCreateStatus.value = status
  lessonCreateRemark.value = ''
  lessonCreateDate.value = todayStr()
  lessonCreateOpen.value = true
}

async function onCreateLesson() {
  if (!current.value) return
  if (!lessonCreateDate.value) {
    message.warning('请选择上课日期')
    return
  }
  lessonCreateSaving.value = true
  try {
    const { id } = await createLessonApi({
      schedule_id: current.value.id,
      lesson_date: lessonCreateDate.value,
      status: lessonCreateStatus.value,
      remark: lessonCreateRemark.value.trim() || undefined,
    })
    lessonCreateOpen.value = false
    await loadLessons()
    openLessonEditor(id)
  } catch {
    // 拦截器已提示
  } finally {
    lessonCreateSaving.value = false
  }
}

async function openLessonEditor(id: number) {
  lessonEditOpen.value = true
  try {
    const lesson = await getLessonApi(id)
    lessonEdit.id = lesson.id
    lessonEdit.lesson_date = lesson.lesson_date
    lessonEdit.start_time = lesson.start_time
    lessonEdit.end_time = lesson.end_time
    lessonEdit.teacher_name = lesson.teacher_name || ''
    lessonEdit.room_name = lesson.room_name || ''
    lessonEdit.remark = lesson.remark || ''
    lessonEdit.status = lesson.status
    lessonStudents.value = (lesson.students || []).map((s) => ({ ...s }))
  } catch {
    lessonEditOpen.value = false
  }
}

async function onSaveLesson() {
  if (!lessonEdit.id) return
  lessonEditSaving.value = true
  try {
    await updateLessonApi(lessonEdit.id, {
      status: lessonEdit.status,
      teacher_name: lessonEdit.teacher_name.trim() || undefined,
      room_name: lessonEdit.room_name.trim() || undefined,
      remark: lessonEdit.remark.trim() || undefined,
    })
    if (lessonEdit.status === 1 && lessonStudents.value.length > 0) {
      await saveLessonAttendanceApi(
        lessonEdit.id,
        lessonStudents.value.map((s) => ({ student_id: s.id, status: s.status })),
      )
    }
    message.success('保存成功')
    lessonEditOpen.value = false
    await loadLessons()
    await refreshAfterChange()
  } catch {
    // 拦截器已提示
  } finally {
    lessonEditSaving.value = false
  }
}

async function onDeleteLesson(lesson: Lesson) {
  try {
    await deleteLessonApi(lesson.id)
    message.success('已删除')
    await loadLessons()
  } catch {
    // 拦截器已提示
  }
}

onMounted(async () => {
  if (isSuper.value) {
    institutions.value = await getInstitutionsAllApi()
    if (institutions.value.length === 1) institutionFilter.value = institutions.value[0].id
  }
  await loadAll()
})
</script>

<style scoped>
.sc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.sc-header-left {
  display: flex;
  align-items: center;
  gap: 6px;
}
.sc-title {
  font-size: 17px;
  font-weight: 600;
}
.sc-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sc-grid-row {
  display: grid;
  grid-template-columns: 92px repeat(7, minmax(0, 1fr));
  gap: 8px;
}
.sc-corner {
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  color: rgba(0, 0, 0, 0.55);
  font-size: 12px;
  padding: 2px 2px 6px;
  white-space: nowrap;
}
.sc-day {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
}
.sc-day-chip {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.55);
  padding: 3px 12px;
  border-radius: 999px;
}
.sc-day-chip.is-today {
  background: #1677ff;
  color: #fff;
  font-weight: 500;
}
.sc-cell {
  min-height: 88px;
  border: 1px solid #f0f0f0;
  border-radius: 10px;
  background: #fafafa;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: stretch;
}
.sc-cell-disabled {
  background: repeating-linear-gradient(45deg, transparent 0 6px, rgba(127, 127, 127, 0.05) 6px 12px);
  opacity: 0.55;
}
.sc-cell-active.is-today-day {
  background: rgba(22, 119, 255, 0.05);
  border-color: #1677ff;
}
.sc-plus {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  background: transparent;
  color: rgba(0, 0, 0, 0.45);
  cursor: pointer;
  min-height: 64px;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.sc-plus:hover {
  border-color: #1677ff;
  color: #1677ff;
  background: #fff;
}
.sc-block {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  justify-content: space-between;
  padding: 7px 8px 7px 10px;
  border: 0;
  border-left: 3px solid var(--cc-bar, #1677ff);
  border-radius: 8px;
  background: var(--cc-bg, #eef2f7);
  color: var(--cc-text, #334);
  cursor: pointer;
  text-align: left;
  transition: transform 0.15s, box-shadow 0.15s;
}
.sc-block:hover {
  transform: translateY(-1px);
  box-shadow: 0 5px 14px rgba(15, 23, 42, 0.1);
}
.sc-block-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.sc-block-teacher {
  font-size: 12px;
  font-weight: 500;
  color: var(--cc-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sc-block-count {
  font-size: 11px;
  font-weight: 500;
  color: var(--cc-text);
  background: var(--cc-weak, rgba(127, 127, 127, 0.14));
  border-radius: 999px;
  padding: 1px 6px;
  flex: none;
}
.sc-block-course {
  font-size: 11px;
  color: var(--cc-text);
  opacity: 0.8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sc-course-0 { --cc-bg: #e6f4ff; --cc-text: #0958d9; --cc-bar: #1677ff; --cc-weak: rgba(22, 119, 255, 0.12); }
.sc-course-1 { --cc-bg: #f9f0ff; --cc-text: #531dab; --cc-bar: #722ed1; --cc-weak: rgba(114, 46, 209, 0.12); }
.sc-course-2 { --cc-bg: #f6ffed; --cc-text: #237804; --cc-bar: #52c41a; --cc-weak: rgba(82, 196, 26, 0.13); }
.sc-course-3 { --cc-bg: #fff7e6; --cc-text: #ad4e00; --cc-bar: #fa8c16; --cc-weak: rgba(250, 140, 22, 0.14); }
.sc-course-4 { --cc-bg: #e6fffb; --cc-text: #08979c; --cc-bar: #13c2c2; --cc-weak: rgba(19, 194, 194, 0.13); }
.sc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.sc-cap-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
}
.sc-cap-label {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.55);
}
.sc-cap-count {
  font-size: 13px;
  font-weight: 500;
}
.sc-progress {
  height: 6px;
  border-radius: 999px;
  background: #f0f0f0;
  overflow: hidden;
  margin-bottom: 16px;
}
.sc-progress-bar {
  height: 100%;
  border-radius: 999px;
  background: var(--cc-bar, #1677ff);
  transition: width 0.2s;
}
.sc-student-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 240px;
  overflow: auto;
  margin-bottom: 16px;
}
.sc-student {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 10px;
  padding: 6px 10px;
}
.sc-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--cc-weak, #eef2f7);
  color: var(--cc-text, #334);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 500;
  flex: none;
}
.sc-student-name {
  font-size: 13px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sc-empty {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.45);
  text-align: center;
  padding: 18px 0;
}
.sc-modal-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.sc-hint {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  margin-top: 8px;
}
.sc-slot-tip {
  font-size: 13px;
  color: #1677ff;
  background: rgba(22, 119, 255, 0.08);
  border-radius: 8px;
  padding: 6px 10px;
  margin-bottom: 14px;
}
.sc-lesson-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.sc-lesson-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 420px;
  overflow: auto;
}
.sc-lesson-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 10px;
  padding: 8px 10px;
  cursor: pointer;
  flex-wrap: wrap;
}
.sc-lesson-item:hover {
  border-color: #1677ff;
}
.sc-lesson-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
  flex-wrap: wrap;
}
.sc-lesson-date {
  font-size: 13px;
  font-weight: 500;
}
.sc-lesson-meta {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.55);
}
.sc-lesson-sub {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.sc-lesson-count {
  font-size: 12px;
  color: #1677ff;
}
.sc-lesson-remark {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sc-edit-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.sc-att-list {
  max-height: 300px;
}
@media (max-width: 720px) {
  .sc-grid-row {
    grid-template-columns: 56px repeat(7, minmax(0, 1fr));
    gap: 4px;
  }
  .sc-corner {
    font-size: 11px;
  }
  .sc-cell {
    min-height: 74px;
    padding: 4px;
  }
  .sc-block {
    padding: 5px 5px 5px 7px;
  }
  .sc-edit-grid {
    grid-template-columns: 1fr;
  }
}
</style>
