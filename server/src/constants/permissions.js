// 权限配置常量：模块 / 操作 / 角色 / 默认权限
// 超级管理员恒为全权限（不落库、不受矩阵限制）

export const PERMISSION_MODULES = [
  { module: 'institutions', label: '机构管理' },
  { module: 'users', label: '账号管理' },
  { module: 'dict', label: '数据字典' },
  { module: 'permissions', label: '权限配置' },
  { module: 'leads', label: '线索管理' },
  { module: 'students', label: '学员管理' },
  { module: 'courses', label: '课程管理' },
  { module: 'classrooms', label: '教室管理' },
  { module: 'schedules', label: '排课' },
  { module: 'lessons', label: '考勤记录' },
  { module: 'evaluations', label: '课后评价' },
];

export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete'];

export const ACTION_LABELS = {
  view: '查看',
  create: '新增',
  edit: '编辑',
  delete: '删除',
};

export const ROLE_LABELS = {
  super_admin: '超级管理员',
  principal: '校长',
  sales: '销售',
  teacher: '老师',
};

// 仅超级管理员可用的模块（非超管角色不授予）
export const SUPER_ADMIN_ONLY_MODULES = ['institutions', 'permissions'];

// 可配置权限的角色（super_admin 不落库）
export const PERMISSION_ROLES = ['principal', 'sales', 'teacher'];

// 默认权限矩阵（与首期代码内硬编码权限保持一致）
export const DEFAULT_PERMISSIONS = {
  principal: {
    users: ['view', 'create', 'edit', 'delete'],
    dict: ['view'],
    leads: ['view', 'create', 'edit', 'delete'],
    students: ['view', 'create', 'edit', 'delete'],
    courses: ['view', 'create', 'edit', 'delete'],
    classrooms: ['view', 'create', 'edit', 'delete'],
    schedules: ['view', 'create', 'edit', 'delete'],
    lessons: ['view', 'create', 'edit', 'delete'],
    evaluations: ['view'],
  },
  sales: {
    dict: ['view'],
    leads: ['view', 'create', 'edit', 'delete'],
    students: ['view', 'create', 'edit', 'delete'],
    courses: ['view'],
    evaluations: ['view'],
  },
  teacher: {
    dict: ['view'],
    students: ['view'],
    courses: ['view'],
    classrooms: ['view'],
    schedules: ['view'],
    lessons: ['view', 'create', 'edit'],
    evaluations: ['view', 'create'],
  },
};
