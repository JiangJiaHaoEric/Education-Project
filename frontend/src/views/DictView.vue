<template>
  <a-card>
    <div class="toolbar">
      <a-select
        v-model:value="typeFilter"
        placeholder="字典类型"
        allow-clear
        style="width: 200px"
        @change="onSearch"
      >
        <a-select-option v-for="t in types" :key="t" :value="t">{{ typeLabels[t] || t }}</a-select-option>
      </a-select>
      <a-button v-if="isSuper" type="primary" @click="openCreate">
        <template #icon><PlusOutlined /></template>
        新增字典项
      </a-button>
    </div>

    <a-table row-key="id" :loading="loading" :columns="columns" :data-source="list" :pagination="false">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'enabled'">
          <a-tag :color="record.enabled === 1 ? 'green' : 'default'">
            {{ record.enabled === 1 ? '启用' : '停用' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'action' && isSuper">
          <a-space>
            <a @click="openEdit(record)">编辑</a>
            <a-popconfirm title="确定删除该字典项？" @confirm="onDelete(record)">
              <a class="danger">删除</a>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑字典项' : '新增字典项'"
      :confirm-loading="submitting"
      @ok="onSubmit"
    >
      <a-form ref="formRef" :model="form" :rules="rules" layout="vertical">
        <a-form-item label="类型编码" name="type_code">
          <a-input v-model:value="form.type_code" placeholder="如 lead_source" />
        </a-form-item>
        <a-form-item label="字典键" name="item_key">
          <a-input v-model:value="form.item_key" placeholder="如 walkin" />
        </a-form-item>
        <a-form-item label="字典值" name="item_value">
          <a-input v-model:value="form.item_value" placeholder="如 地推拉访" />
        </a-form-item>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="排序" name="sort">
              <a-input-number v-model:value="form.sort" :min="0" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="启用" name="enabled">
              <a-switch v-model:checked="form.enabled" :checked-value="1" :un-checked-value="0" />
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
  createDictApi,
  deleteDictApi,
  getDictAllApi,
  getDictGroupedApi,
  updateDictApi,
} from '@/api/dict'
import { useAuthStore } from '@/stores/auth'
import type { DictGroup, DictItem } from '@/types'

const typeLabels: Record<string, string> = {
  lead_source: '线索来源',
  lead_status: '线索状态',
  student_status: '学员状态',
  pay_method: '缴费方式',
}

const columns = [
  { title: '类型编码', dataIndex: 'type_code', key: 'type_code', width: 160 },
  { title: '字典键', dataIndex: 'item_key', key: 'item_key', width: 140 },
  { title: '字典值', dataIndex: 'item_value', key: 'item_value', width: 160 },
  { title: '排序', dataIndex: 'sort', key: 'sort', width: 80 },
  { title: '状态', key: 'enabled', width: 90 },
  { title: '操作', key: 'action', width: 120 },
]

const auth = useAuthStore()
const isSuper = computed(() => auth.user?.role === 'super_admin')

const loading = ref(false)
const list = ref<DictItem[]>([])
const types = ref<string[]>([])
const typeFilter = ref<string | undefined>()

async function load() {
  loading.value = true
  try {
    if (isSuper.value) {
      const rows = await getDictAllApi()
      list.value = typeFilter.value ? rows.filter((r) => r.type_code === typeFilter.value) : rows
      types.value = [...new Set(rows.map((r) => r.type_code))]
    } else {
      const grouped: DictGroup = await getDictGroupedApi()
      types.value = Object.keys(grouped)
      const rows: DictItem[] = []
      for (const [typeCode, items] of Object.entries(grouped)) {
        if (typeFilter.value && typeCode !== typeFilter.value) continue
        for (const item of items) {
          rows.push({ ...item, type_code: typeCode, enabled: 1 })
        }
      }
      list.value = rows
    }
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function onSearch() {
  load()
}

const formRef = ref<FormInstance>()
const modalOpen = ref(false)
const submitting = ref(false)
const editingId = ref<number | null>(null)

const emptyForm = { type_code: '', item_key: '', item_value: '', sort: 0, enabled: 1 }
const form = reactive({ ...emptyForm })
const rules: Record<string, Rule[]> = {
  type_code: [{ required: true, message: '请输入类型编码', trigger: 'blur' }],
  item_key: [{ required: true, message: '请输入字典键', trigger: 'blur' }],
  item_value: [{ required: true, message: '请输入字典值', trigger: 'blur' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { ...emptyForm, type_code: typeFilter.value || '' })
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: DictItem) {
  editingId.value = record.id
  Object.assign(form, {
    type_code: record.type_code,
    item_key: record.item_key,
    item_value: record.item_value,
    sort: record.sort,
    enabled: record.enabled,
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
      await updateDictApi(editingId.value, { ...form })
      message.success('更新成功')
    } else {
      await createDictApi({ ...form })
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

async function onDelete(record: DictItem) {
  try {
    await deleteDictApi(record.id)
    message.success('删除成功')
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
  align-items: center;
  gap: 12px;
}
.danger {
  color: #ff4d4f;
}
</style>
