<template>
  <div class="login-page">
    <div class="login-bg"></div>
    <div class="login-shell">
      <div class="login-brand">
        <div class="brand-logo">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8.211 2.047a.5.5 0 0 0-.422 0l-7.5 3.5a.5.5 0 0 0 .025.917l7.5 3a.5.5 0 0 0 .372 0L14 7.14V13a1 1 0 0 0-1 1v2h3v-2a1 1 0 0 0-1-1V6.739l.686-.275a.5.5 0 0 0 .025-.917zM8 8.46 1.758 5.965 8 3.052l6.242 2.913z"/>
            <path d="M4.176 9.032a.5.5 0 0 0-.656.327l-.5 1.7a.5.5 0 0 0 .294.605l4.5 1.8a.5.5 0 0 0 .372 0l4.5-1.8a.5.5 0 0 0 .294-.605l-.5-1.7a.5.5 0 0 0-.656-.327L8 10.466zm-.068 1.873.22-.748 3.496 1.311a.5.5 0 0 0 .352 0l3.496-1.311.22.748L8 12.46z"/>
          </svg>
        </div>
        <h1 class="brand-name">教育管理系统</h1>
        <p class="brand-slogan">让机构的线索、报名、排课与评价更简单</p>
        <ul class="brand-points">
          <li><CheckCircleOutlined /> 线索 → 报名 → 在读 → 课后评价，全流程管理</li>
          <li><CheckCircleOutlined /> 周课表排课、考勤与多角色权限配置</li>
          <li><CheckCircleOutlined /> 多机构数据隔离，安全可控</li>
        </ul>
      </div>
      <div class="login-panel">
        <a-card class="login-card" :bordered="false">
          <div class="login-title">
            <h2>欢迎回来</h2>
            <p>请使用您的账号密码登录</p>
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
            <a-button class="login-btn" type="primary" html-type="submit" size="large" block :loading="loading">
              登 录
            </a-button>
          </a-form>
          <div class="login-tip">默认账号：admin / admin123</div>
        </a-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { CheckCircleOutlined, LockOutlined, UserOutlined } from '@ant-design/icons-vue'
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
  position: relative;
  overflow: hidden;
}
.login-bg {
  position: absolute;
  inset: 0;
  background: url(/login-bg.webp) center / cover no-repeat;
}
.login-bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    135deg,
    rgba(15, 26, 64, 0.92) 0%,
    rgba(47, 84, 235, 0.78) 55%,
    rgba(89, 126, 247, 0.62) 100%
  );
}
.login-shell {
  position: relative;
  z-index: 1;
  width: min(960px, calc(100vw - 32px));
  display: flex;
  align-items: stretch;
  gap: 56px;
}
.login-brand {
  flex: 1 1 auto;
  min-width: 0;
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 24px 0;
}
.brand-logo {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 22px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}
.brand-logo svg {
  width: 30px;
  height: 30px;
  fill: #fff;
}
.brand-name {
  margin: 0 0 10px;
  font-size: 34px;
  font-weight: 700;
  letter-spacing: 1px;
}
.brand-slogan {
  margin: 0 0 30px;
  font-size: 15px;
  color: rgba(255, 255, 255, 0.78);
}
.brand-points {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.brand-points li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
}
.brand-points :deep(.anticon) {
  color: #b7c4ff;
}
.login-panel {
  flex: 0 0 400px;
  display: flex;
  align-items: center;
}
.login-card {
  width: 100%;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(14px);
  box-shadow: 0 20px 60px rgba(10, 20, 60, 0.28);
  padding: 8px;
}
.login-title {
  margin-bottom: 28px;
  text-align: center;
}
.login-title h2 {
  margin-bottom: 6px;
  font-size: 22px;
  font-weight: 700;
}
.login-title p {
  color: #8c8c8c;
  margin: 0;
}
.login-btn {
  height: 44px;
  font-size: 16px;
  letter-spacing: 4px;
  border: none;
  background: linear-gradient(90deg, #2f54eb, #597ef7);
  box-shadow: 0 8px 20px rgba(47, 84, 235, 0.35);
}
.login-btn:hover {
  background: linear-gradient(90deg, #3f63f5, #6d8dfa) !important;
}
.login-tip {
  margin-top: 16px;
  color: #bfbfbf;
  font-size: 12px;
  text-align: center;
}
@media (max-width: 900px) {
  .login-brand {
    display: none;
  }
  .login-shell {
    justify-content: center;
  }
}
</style>
