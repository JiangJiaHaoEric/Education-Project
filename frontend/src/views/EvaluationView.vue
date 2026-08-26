<template>
  <a-card>
    <a-row v-if="canCreate" :gutter="16" class="eval-row">
      <a-col :span="24">
        <a-alert type="info" show-icon message="评价规则：只能给自己教的学生打评价，同一学员同一天最多一条。" />
      </a-col>
      <a-col :span="8">
        <a-form layout="vertical">
          <a-form-item label="学员" required>
            <a-select v-model:value="evalForm.student_id" placeholder="选择我的学员" show-search option-filter-prop="label">
              <a-select-option v-for="s in myStudents" :key="s.id" :value="s.id" :label="`${s.name}（${s.parent_phone}）`">
                {{ s.name }}（{{ s.parent_phone }}）
              </a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="评分">
            <a-rate v-model:value="evalForm.stars" />
          </a-form-item>
          <a-form-item label="评价日期">
            <a-date-picker v-model:value="evalForm.eval_date" format="YYYY-MM-DD" style="width: 100%" />
          </a-form-item>
          <a-form-item label="备注（选填）">
            <a-textarea v-model:value="evalForm.remark" :rows="3" placeholder="课堂表现、作业情况等" />
          </a-form-item>
          <a-button type="primary" :loading="submitting" @click="onSubmit">提交评价</a-button>
        </a-form>
      </a-col>
      <a-col :span="16">
        <a-table
          row-key="id"
          :loading="loading"
          :columns="columns"
          :data-source="list"
          :pagination="pagination"
          @change="onTableChange"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'stars'">
              <a-rate :value="record.stars" disabled />
            </template>
          </template>
        </a-table>
      </a-col>
    </a-row>
    <a-table
      v-else
      row-key="id"
      :loading="loading"
      :columns="columns"
      :data-source="list"
      :pagination="pagination"
      @change="onTableChange"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'stars'">
          <a-rate :value="record.stars" disabled />
        </template>
      </template>
    </a-table>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import dayjs, { type Dayjs } from 'dayjs'
import { createEvaluationApi, getEvaluationsApi, getMyStudentsApi } from '@/api/evaluations'
import { useAuthStore } from '@/stores/auth'
import type { Evaluation } from '@/types'

const columns = [
  { title: '学员', dataIndex: 'student_name', key: 'student_name', width: 110 },
  { title: '评价老师', dataIndex: 'teacher_name', key: 'teacher_name', width: 110 },
  { title: '评分', key: 'stars', width: 160 },
  { title: '备注', dataIndex: 'remark', key: 'remark' },
  { title: '评价日期', dataIndex: 'eval_date', key: 'eval_date', width: 120 },
  { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
]

const auth = useAuthStore()
const canCreate = computed(() => auth.can('evaluations', 'create'))

const loading = ref(false)
const submitting = ref(false)
const list = ref<Evaluation[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const myStudents = ref<{ id: number; name: string; parent_phone: string }[]>([])

const evalForm = reactive({
  student_id: undefined as number | undefined,
  stars: 5,
  eval_date: dayjs() as Dayjs,
  remark: '',
})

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
    const data = await getEvaluationsApi({ page: page.value, pageSize: pageSize.value })
    list.value = data.list
    total.value = data.total
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function onTableChange(pag: { current?: number; pageSize?: number }) {
  page.value = pag.current || 1
  pageSize.value = pag.pageSize || 10
  load()
}

async function onSubmit() {
  if (!evalForm.student_id) {
    message.warning('请选择学员')
    return
  }
  submitting.value = true
  try {
    await createEvaluationApi({
      student_id: evalForm.student_id,
      stars: evalForm.stars,
      remark: evalForm.remark,
      eval_date: evalForm.eval_date.format('YYYY-MM-DD'),
    })
    message.success('评价成功')
    evalForm.remark = ''
    load()
  } catch {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  if (canCreate.value) {
    myStudents.value = await getMyStudentsApi()
    evalForm.student_id = myStudents.value[0]?.id
  }
  load()
})
</script>

<style scoped>
.eval-row {
  margin-bottom: 16px;
}
</style>
