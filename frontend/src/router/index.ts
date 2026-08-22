import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { Role } from '@/types'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { title: '登录' },
    },
    {
      path: '/',
      component: () => import('@/views/LayoutView.vue'),
      redirect: '/courses',
      children: [
        {
          path: 'courses',
          name: 'courses',
          component: () => import('@/views/CourseView.vue'),
          meta: { title: '课程管理' },
        },
        {
          path: 'leads',
          name: 'leads',
          component: () => import('@/views/LeadView.vue'),
          meta: { title: '线索管理', roles: ['super_admin', 'principal', 'sales'] },
        },
        {
          path: 'students',
          name: 'students',
          component: () => import('@/views/StudentView.vue'),
          meta: { title: '学员管理' },
        },
        {
          path: 'schedules',
          name: 'schedules',
          component: () => import('@/views/ScheduleView.vue'),
          meta: { title: '排课', roles: ['super_admin', 'principal', 'teacher'] },
        },
        {
          path: 'attendance',
          name: 'attendance',
          component: () => import('@/views/AttendanceView.vue'),
          meta: { title: '考勤记录', roles: ['super_admin', 'principal', 'teacher'] },
        },
        {
          path: 'evaluations',
          name: 'evaluations',
          component: () => import('@/views/EvaluationView.vue'),
          meta: { title: '课后评价' },
        },
        {
          path: 'users',
          name: 'users',
          component: () => import('@/views/UserView.vue'),
          meta: { title: '账号管理', roles: ['super_admin', 'principal'] },
        },
        {
          path: 'dict',
          name: 'dict',
          component: () => import('@/views/DictView.vue'),
          meta: { title: '数据字典', roles: ['super_admin', 'principal'] },
        },
        {
          path: 'institutions',
          name: 'institutions',
          component: () => import('@/views/InstitutionView.vue'),
          meta: { title: '机构管理', roles: ['super_admin'] },
        },
      ],
    },
  ],
})

router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - 教育管理系统` : '教育管理系统'
  const loggedIn = !!getToken()
  if (!loggedIn && to.path !== '/login') {
    return { path: '/login' }
  }
  if (loggedIn && to.path === '/login') {
    return { path: '/courses' }
  }
  const auth = useAuthStore()
  const roles = to.meta.roles as Role[] | undefined
  if (loggedIn && roles && auth.user && !roles.includes(auth.user.role)) {
    return { path: '/courses' }
  }
})

export default router
