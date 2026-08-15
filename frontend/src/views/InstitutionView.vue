<template>
  <a-card>
    <div class="toolbar">
      <a-input-search
        v-model:value="keyword"
        placeholder="搜索机构名称 / 联系人"
        allow-clear
        style="width: 280px"
        @search="onSearch"
      />
      <a-button type="primary" @click="openCreate">
        <template #icon><PlusOutlined /></template>
        新增机构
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
        <template v-if="column.key === 'status'">
          <a-tag :color="record.status === 1 ? 'green' : 'default'">
            {{ record.status === 1 ? '启用' : '停用' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space>
            <a @click="openEdit(record)">编辑</a>
            <a @click="toggleStatus(record)">
              {{ record.status === 1 ? '停用' : '启用' }}
            </a>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑机构' : '新增机构'"
      :confirm-loading="submitting"
      @ok="onSubmit"
    >
      <a-form ref="formRef" :model="form" :rules="rules" layout="vertical">
        <a-form-item label="机构名称" name="name">
          <a-input v-model:value="form.name" placeholder="请输入机构名称" />
        </a-form-item>
        <a-form-item label="联系人" name="contact_name">
          <a-input v-model:value="form.contact_name" placeholder="选填" />
        </a-form-item>
        <a-form-item label="联系电话" name="contact_phone">
          <a-input v-model:value="form.contact_phone" placeholder="选填" />
        </a-form-item>
        <a-form-item label="状态" name="status">
          <a-switch
            v-model:checked="form.status"
            checked-children="启用"
            un-checked-children="停用"
            :checked-value="1"
            :un-checked-value="0"
          />
        </a-form-item>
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
  createInstitutionApi,
  getInstitutionsApi,
  updateInstitutionApi,
} from '@/api/institutions'
import type { Institution } from '@/types'

const columns = [
  { title: '机构名称', dataIndex: 'name', key: 'name' },
  { title: '联系人', dataIndex: 'contact_name', key: 'contact_name', width: 120 },
  { title: '联系电话', dataIndex: 'contact_phone', key: 'contact_phone', width: 140 },
  { title: '状态', key: 'status', width: 90 },
  { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
  { title: '操作', key: 'action', width: 120 },
]

const loading = ref(false)
const list = ref<Institution[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')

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
    const data = await getInstitutionsApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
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

const emptyForm = { name: '', contact_name: '', contact_phone: '', status: 1 }
const form = reactive({ ...emptyForm })
const rules: Record<string, Rule[]> = {
  name: [{ required: true, message: '请输入机构名称', trigger: 'blur' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(form, emptyForm)
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: Institution) {
  editingId.value = record.id
  Object.assign(form, {
    name: record.name,
    contact_name: record.contact_name || '',
    contact_phone: record.contact_phone || '',
    status: record.status,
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
      await updateInstitutionApi(editingId.value, { ...form })
      message.success('更新成功')
    } else {
      await createInstitutionApi({ ...form })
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

async function toggleStatus(record: Institution) {
  try {
    await updateInstitutionApi(record.id, { status: record.status === 1 ? 0 : 1 })
    message.success(record.status === 1 ? '已停用' : '已启用')
    load()
  } catch {
    // 拦截器已提示
  }
}

onMounted(load)
</script>

<style scoped>
.toolbar {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
</style>
