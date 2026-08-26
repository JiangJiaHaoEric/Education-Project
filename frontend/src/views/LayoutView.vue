<template>
  <a-layout class="layout">
    <a-layout-sider v-model:collapsed="collapsed" :trigger="null" collapsible>
      <div class="logo">
        <svg
          class="logo-icon"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M8.211 2.047a.5.5 0 0 0-.422 0l-7.5 3.5a.5.5 0 0 0 .025.917l7.5 3a.5.5 0 0 0 .372 0L14 7.14V13a1 1 0 0 0-1 1v2h3v-2a1 1 0 0 0-1-1V6.739l.686-.275a.5.5 0 0 0 .025-.917zM8 8.46 1.758 5.965 8 3.052l6.242 2.913z"/>
          <path d="M4.176 9.032a.5.5 0 0 0-.656.327l-.5 1.7a.5.5 0 0 0 .294.605l4.5 1.8a.5.5 0 0 0 .372 0l4.5-1.8a.5.5 0 0 0 .294-.605l-.5-1.7a.5.5 0 0 0-.656-.327L8 10.466zm-.068 1.873.22-.748 3.496 1.311a.5.5 0 0 0 .352 0l3.496-1.311.22.748L8 12.46z"/>
        </svg>
        <span>{{ collapsed ? 'EDU' : '教育管理系统' }}</span>
      </div>
      <a-menu theme="dark" mode="inline" :selected-keys="[activeKey]" @click="onMenuClick">
        <a-menu-item v-for="item in visibleMenus" :key="item.key">
          <component :is="item.icon" />
          <span>{{ item.label }}</span>
        </a-menu-item>
      </a-menu>
    </a-layout-sider>
    <a-layout>
      <a-layout-header class="header">
        <MenuUnfoldOutlined v-if="collapsed" class="trigger" @click="collapsed = false" />
        <MenuFoldOutlined v-else class="trigger" @click="collapsed = true" />
        <a-dropdown>
          <span class="user-info">
            <UserOutlined />
            <span>{{ auth.user?.name }}</span>
            <a-tag v-if="auth.user?.institution_name" color="blue" class="inst-tag">
              {{ auth.user.institution_name }}
            </a-tag>
            <DownOutlined />
          </span>
          <template #overlay>
            <a-menu @click="onUserMenu">
              <a-menu-item key="logout">退出登录</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-layout-header>
      <a-layout-content class="content">
        <router-view />
      </a-layout-content>
    </a-layout>
  </a-layout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  AppstoreOutlined,
  BookOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  DownOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ReadOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/stores/auth'

interface MenuItem {
  key: string
  label: string
  path: string
  icon: unknown
  roles: string[]
  permission: string
}

const menus: MenuItem[] = [
  { key: 'leads', label: '线索管理', path: '/leads', icon: CarryOutOutlined, roles: ['super_admin', 'principal', 'sales'], permission: 'leads' },
  { key: 'courses', label: '课程管理', path: '/courses', icon: BookOutlined, roles: ['super_admin', 'principal', 'sales', 'teacher'], permission: 'courses' },
  { key: 'students', label: '学员管理', path: '/students', icon: TeamOutlined, roles: ['super_admin', 'principal', 'sales', 'teacher'], permission: 'students' },
  { key: 'attendance', label: '考勤记录', path: '/attendance', icon: CalendarOutlined, roles: ['super_admin', 'principal', 'teacher'], permission: 'lessons' },
  { key: 'evaluations', label: '课后评价', path: '/evaluations', icon: ReadOutlined, roles: ['super_admin', 'principal', 'sales', 'teacher'], permission: 'evaluations' },
  { key: 'users', label: '账号管理', path: '/users', icon: UserOutlined, roles: ['super_admin', 'principal'], permission: 'users' },
  { key: 'dict', label: '数据字典', path: '/dict', icon: SettingOutlined, roles: ['super_admin', 'principal', 'sales', 'teacher'], permission: 'dict' },
  { key: 'institutions', label: '机构管理', path: '/institutions', icon: AppstoreOutlined, roles: ['super_admin'], permission: 'institutions' },
  { key: 'permissions', label: '权限配置', path: '/permissions', icon: SafetyCertificateOutlined, roles: ['super_admin'], permission: 'permissions' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const collapsed = ref(false)

const visibleMenus = computed(() =>
  menus.filter(
    (m) => auth.user && m.roles.includes(auth.user.role) && auth.can(m.permission, 'view'),
  ),
)
const activeKey = computed(() => {
  const hit = menus.find((m) => route.path.startsWith(m.path))
  return hit ? hit.key : ''
})

function onMenuClick({ key }: { key: string }) {
  const hit = menus.find((m) => m.key === key)
  if (hit) router.push(hit.path)
}

function onUserMenu({ key }: { key: string }) {
  if (key === 'logout') {
    auth.logout()
    message.success('已退出登录')
    router.push('/login')
  }
}
</script>

<style scoped>
.layout {
  min-height: 100vh;
}
.logo {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
}
.logo-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}
.header {
  padding: 0 16px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.trigger {
  font-size: 18px;
  cursor: pointer;
}
.user-info {
  color: rgba(0, 0, 0, 0.88);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.inst-tag {
  margin-inline-end: 0;
}
.content {
  margin: 16px;
}
</style>
