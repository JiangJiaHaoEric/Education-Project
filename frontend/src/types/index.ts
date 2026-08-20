export type Role = 'super_admin' | 'principal' | 'sales' | 'teacher'

export interface UserInfo {
  id: number
  username: string
  name: string
  phone?: string | null
  role: Role
  institution_id: number | null
  institution_name?: string | null
}

export interface LoginResult {
  token: string
  user: UserInfo
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

export interface Institution {
  id: number
  name: string
  contact_name: string
  contact_phone: string
  status: number
  created_at: string
}

export interface UserRecord {
  id: number
  username: string
  name: string
  phone: string
  role: Role
  institution_id: number | null
  institution_name: string | null
  status: number
  created_at: string
}

export interface DictItem {
  id: number
  type_code: string
  item_key: string
  item_value: string
  sort: number
  enabled: number
}

export interface DictOption {
  id: number
  item_key: string
  item_value: string
  sort: number
}

export type DictGroup = Record<string, DictOption[]>

export interface Lead {
  id: number
  institution_id: number
  name: string
  phone: string
  source: string
  status: string
  owner_id: number | null
  owner_name: string | null
  intent_course: string
  remark: string
  created_at: string
  updated_at: string
}

export interface LeadPayload {
  name: string
  phone: string
  source: string
  status: string
  intent_course?: string
  remark?: string
  institution_id?: number
}

export interface LeadEnrollPayload {
  course_id: number
  teacher_id: number
  pay_amount: number
  pay_method: string
  sign_sales_id: number
  channel: string
  pay_time?: string
}

export interface Enrollment {
  id: number
  student_id: number
  course_id: number
  course_name: string
  course_code: string
  status: string
  pay_amount: number
  pay_time: string
  pay_method: string
}

export interface Student {
  id: number
  institution_id: number
  name: string
  parent_phone: string
  teacher_id: number
  teacher_name: string
  created_by: number
  created_by_name: string
  remark: string
  enrollments: Enrollment[]
}

export interface StudentPayload {
  name: string
  parent_phone: string
  teacher_id: number
  remark?: string
  course_id?: number
  pay_amount?: number
  pay_time?: string
  pay_method?: string
  status?: string
  institution_id?: number
}

export interface EnrollmentPayload {
  course_id?: number
  status?: string
  pay_amount?: number
  pay_time?: string
  pay_method?: string
}

export interface Evaluation {
  id: number
  student_id: number
  student_name: string
  teacher_id: number
  teacher_name: string
  stars: number
  remark: string
  eval_date: string
  created_at: string
}

export interface Course {
  id: number
  institution_id: number
  name: string
  code: string
  teacher: string
  credit: number
  hours: number
  description: string
  status: number
  institution_name?: string
  created_at: string
}

export interface CoursePayload {
  name: string
  code: string
  teacher?: string
  credit?: number
  hours?: number
  description?: string
  status?: number
  institution_id?: number
}
