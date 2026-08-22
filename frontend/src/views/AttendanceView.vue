<template>
  <a-card :loading="loading">
    <div class="at-header">
      <a-radio-group v-model:value="quick" @change="applyQuick">
        <a-radio-button value="today">今天</a-radio-button>
        <a-radio-button value="week">本周</a-radio-button>
        <a-radio-button value="lastweek">上周</a-radio-button>
      </a-radio-group>
      <a-date-picker v-model:value="dateFrom" value-format="YYYY-MM-DD" placeholder="开始日期" />
      <span class="at-sep">至</span>
      <a-date-picker v-model:value="dateTo" value-format="YYYY-MM-DD" placeholder="结束日期" />
      <a-input
        v-model:value="keyword"
        placeholder="搜索学员姓名"
        allow-clear
        style="width: 170px"
        @press-enter="load"
      />
      <a-button type="primary" @click="load">查询</a-button>
      <a-select
        v-if="isSuper"
        v-model:value="institutionFilter"
        placeholder="选择机构"
        allow-clear
        style="width: 180px"
        @change="load"
      >
        <a-select-option v-for="i in institutions" :key="i.id" :value="i.id">{{ i.name }}</a-select-option>
      </a-select>
    </div>

    <a-radio-group v-model:value="viewMode" class="at-mode">
      <a-radio-button value="lesson">按课程</a-radio-button>
      <a-radio-button value="student">按学员</a-radio-button>
    </a-radio-group>

    <div v-if="loaded" class="at-summary">
      共 {{ filteredLessons.length }} 节上课记录；出勤 {{ totalPresent }} 人次，请假 {{ totalAbsent }} 人次
      <template v-if="cancelledCount">，临时停课 {{ cancelledCount }} 节</template>
    </div>

    <a-table
      v-if="viewMode === 'lesson'"
      :data-source="filteredLessons"
      :columns="lessonColumns"
      row-key="id"
      :pagination="false"
      size="middle"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'date'">{{ formatDate(record.lesson_date) }}</template>
        <template v-else-if="column.key === 'time'">{{ record.start_time }}-{{ record.end_time }}</template>
        <template v-else-if="column.key === 'status'">
          <a-tag :color="record.status === 0 ? 'orange' : 'green'">
            {{ record.status === 0 ? '停课' : '已上课' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'att'">
          <span v-if="record.status === 1">{{ record.present_count }}/{{ record.student_count }}</span>
          <span v-else>—</span>
        </template>
      </template>
      <template #expandedRowRender="{ record }">
        <div v-if="record.status === 0" class="at-empty">{{ record.remark || '临时停课' }}</div>
        <div v-else-if="!record.students || record.students.length === 0" class="at-empty">该节课没有学员考勤记录</div>
        <div v-else class="at-students">
          <a-tag v-for="st in record.students" :key="st.id" :color="st.status === 'present' ? 'green' : 'red'">
            {{ st.name }} · {{ st.status === 'present' ? '出勤' : '请假' }}
          </a-tag>
        </div>
      </template>
    </a-table>

    <a-table
      v-else
      :data-source="studentRows"
      :columns="studentColumns"
      :pagination="{ pageSize: 50 }"
      size="middle"
      row-key="key"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'date'">{{ formatDate(record.lesson_date) }}</template>
        <template v-else-if="column.key === 'status'">
          <a-tag :color="record.status === 'present' ? 'green' : 'red'">
            {{ record.status === 'present' ? '出勤' : '请假' }}
          </a-tag>
        </template>
      </template>
    </a-table>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import { getLessonsApi } from '@/api/lessons'
import { getInstitutionsAllApi } from '@/api/institutions'
import { useAuthStore } from '@/stores/auth'
import type { Lesson } from '@/types'

const auth = useAuthStore()
const isSuper = computed(() => auth.user?.role === 'super_admin')
const institutionFilter = ref<number | undefined>(isSuper.value ? undefined : (auth.user?.institution_id ?? undefined))
const institutions = ref<{ id: number; name: string }[]>([])

const loading = ref(false)
const loaded = ref(false)
const lessons = ref<Lesson[]>([])
const quick = ref('week')
const dateFrom = ref<string>()
const dateTo = ref<string>()
const keyword = ref('')
const viewMode = ref<'lesson' | 'student'>('lesson')

const lessonColumns = [
  { title: '日期', key: 'date' },
  { title: '课程', dataIndex: 'course_name', key: 'course_name' },
  { title: '时间段', key: 'time' },
  { title: '老师', dataIndex: 'teacher_name', key: 'teacher_name' },
  { title: '教室', dataIndex: 'room_name', key: 'room_name' },
  { title: '状态', key: 'status' },
  { title: '出勤', key: 'att' },
]

const studentColumns = [
  { title: '日期', key: 'date' },
  { title: '课程', dataIndex: 'course_name', key: 'course_name' },
  { title: '时间段', key: 'time' },
  { title: '学员', dataIndex: 'student_name', key: 'student_name' },
  { title: '考勤', key: 'status' },
]

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function toStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function mondayOf(d: Date) {
  const x = new Date(d)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

function dayLabel(day: number) {
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  return days[day - 1] || ''
}

function formatDate(dateStr: string) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T00:00:00`)
  const wd = ((d.getDay() + 6) % 7) + 1
  return `${dateStr} ${dayLabel(wd)}`
}

function applyQuick() {
  const now = new Date()
  if (quick.value === 'today') {
    dateFrom.value = toStr(now)
    dateTo.value = toStr(now)
  } else if (quick.value === 'week') {
    const m = mondayOf(now)
    const s = new Date(m)
    s.setDate(s.getDate() + 6)
    dateFrom.value = toStr(m)
    dateTo.value = toStr(s)
  } else {
    const m = mondayOf(now)
    m.setDate(m.getDate() - 7)
    const s = new Date(m)
    s.setDate(s.getDate() + 6)
    dateFrom.value = toStr(m)
    dateTo.value = toStr(s)
  }
  load()
}

async function load() {
  if (!dateFrom.value || !dateTo.value) {
    message.warning('请选择日期范围')
    return
  }
  const instId = institutionFilter.value
  if (!instId) {
    lessons.value = []
    loaded.value = true
    return
  }
  loading.value = true
  try {
    const res = await getLessonsApi({
      date_from: dateFrom.value,
      date_to: dateTo.value,
      with_students: 1,
      institution_id: isSuper.value ? instId : undefined,
    })
    lessons.value = res.list
    loaded.value = true
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

const filteredLessons = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return lessons.value
  return lessons.value.filter((l) => (l.students || []).some((st) => st.name.toLowerCase().includes(kw)))
})

const totalPresent = computed(() =>
  filteredLessons.value.reduce((n, l) => n + (l.present_count || 0), 0),
)
const totalAbsent = computed(() =>
  filteredLessons.value.reduce((n, l) => n + ((l.student_count || 0) - (l.present_count || 0)), 0),
)
const cancelledCount = computed(() => filteredLessons.value.filter((l) => l.status === 0).length)

const studentRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const rows: {
    key: string
    lesson_date: string
    course_name: string
    start_time: string
    end_time: string
    student_name: string
    status: string
  }[] = []
  lessons.value.forEach((l) => {
    if (l.status !== 1 || !l.students) return
    l.students.forEach((st) => {
      if (kw && !st.name.toLowerCase().includes(kw)) return
      rows.push({
        key: `${l.id}-${st.id}`,
        lesson_date: l.lesson_date,
        course_name: l.course_name || '',
        start_time: l.start_time,
        end_time: l.end_time,
        student_name: st.name,
        status: st.status,
      })
    })
  })
  return rows
})

onMounted(async () => {
  if (isSuper.value) {
    institutions.value = await getInstitutionsAllApi()
    if (institutions.value.length === 1) institutionFilter.value = institutions.value[0].id
  }
  applyQuick()
})
</script>

<style scoped>
.at-header {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.at-sep {
  color: rgba(0, 0, 0, 0.45);
}
.at-mode {
  margin-bottom: 12px;
}
.at-summary {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.65);
  background: #f6f8fa;
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 12px;
}
.at-students {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.at-empty {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.45);
  padding: 8px 0;
}
</style>
