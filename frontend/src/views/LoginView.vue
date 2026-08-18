<template>
  <div class="login-page">
    <a-card class="login-card">
      <div class="login-title">
        <h2>教育管理系统</h2>
        <p>请登录您的账号</p>
      </div>
      <a-form :model="form" :rules="rules" layout="vertical" @finish="onSubmit">
        <a-form-item name="username">
          <a-input v-model:value="form.username" size="large" placeholder="用户名" allow-clear>
            <template #prefix><UserOutlined /></template>
          </a-input>
        </a-form-item>
        <a-form-item name="password">
          <a-input-password v-model:value="form.password" size="large" placeholder="密码" allow-clear>
            <template #prefix><LockOutlined /></template>
          </a-input-password>
        </a-form-item>
        <a-button type="primary" html-type="submit" size="large" block :loading="loading">
          登 录
        </a-button>
      </a-form>
      <div class="login-tip">默认账号：admin / admin123</div>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { LockOutlined, UserOutlined } from '@ant-design/icons-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const loading = ref(false)

const form = reactive({
  username: '',
  password: '',
})

const rules: Record<string, Rule[]> = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function onSubmit() {
  loading.value = true
  try {
    await auth.login(form.username, form.password)
    message.success('登录成功')
    router.push('/courses')
  } catch {
    // 错误提示由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  /* background: linear-gradient(135deg, rgba(22, 119, 255, 0.55) 0%, rgb(204 208 219 / 78%) 100%), url(/login-bg.webp) center / cover no-repeat; */
  background: url(/login-bg.webp) center / cover no-repeat;
}
.login-card {
  width: 380px;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}
.login-title {
  margin-bottom: 24px;
  text-align: center;
}
.login-title h2 {
  margin-bottom: 4px;
}
.login-title p {
  color: #8c8c8c;
}
.login-tip {
  margin-top: 16px;
  color: #bfbfbf;
  font-size: 12px;
  text-align: center;
}
</style>
