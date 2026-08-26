-- 机构
CREATE TABLE IF NOT EXISTS institutions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  contact_name VARCHAR(50) DEFAULT NULL,
  contact_phone VARCHAR(20) DEFAULT NULL,
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 用户/账号
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(50) NOT NULL,
  phone VARCHAR(20) DEFAULT NULL,
  role ENUM('super_admin', 'principal', 'sales', 'teacher') NOT NULL,
  institution_id INT UNSIGNED DEFAULT NULL COMMENT '超级管理员为空',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_username (username),
  KEY idx_institution (institution_id),
  KEY idx_role (role)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 数据字典
CREATE TABLE IF NOT EXISTS sys_dict (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type_code VARCHAR(50) NOT NULL,
  item_key VARCHAR(50) NOT NULL,
  item_value VARCHAR(100) NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  enabled TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_type_key (type_code, item_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 线索
CREATE TABLE IF NOT EXISTS leads (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  name VARCHAR(50) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  source VARCHAR(50) NOT NULL COMMENT '线索来源（字典 lead_source）',
  status VARCHAR(50) NOT NULL DEFAULT '待跟进' COMMENT '线索状态（字典 lead_status）',
  owner_id INT UNSIGNED DEFAULT NULL COMMENT '跟进销售（空=待分配）',
  intent_course VARCHAR(100) DEFAULT NULL,
  remark VARCHAR(500) DEFAULT NULL,
  deleted_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_institution (institution_id),
  KEY idx_owner (owner_id),
  KEY idx_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 学员
CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  name VARCHAR(50) NOT NULL,
  parent_phone VARCHAR(20) NOT NULL,
  teacher_id INT UNSIGNED NOT NULL COMMENT '指定老师',
  created_by INT UNSIGNED NOT NULL COMMENT '建档销售',
  remark VARCHAR(500) DEFAULT NULL,
  deleted_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_institution (institution_id),
  KEY idx_teacher (teacher_id),
  KEY idx_created_by (created_by)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 报名记录（学员-课程）
CREATE TABLE IF NOT EXISTS student_courses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  course_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT '在读' COMMENT '在读/停课/结业（字典 student_status）',
  pay_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  pay_time DATETIME NOT NULL,
  pay_method VARCHAR(20) NOT NULL COMMENT '现金/微信/支付宝/刷卡（字典 pay_method）',
  sign_sales_id INT UNSIGNED DEFAULT NULL COMMENT '签约销售',
  channel VARCHAR(50) DEFAULT NULL COMMENT '渠道来源（字典 lead_source）',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_student_course (student_id, course_id),
  KEY idx_institution (institution_id),
  KEY idx_course (course_id),
  KEY idx_pay_time (pay_time),
  KEY idx_sign_sales (sign_sales_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 课程
CREATE TABLE IF NOT EXISTS courses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  teacher VARCHAR(50) DEFAULT NULL,
  credit DECIMAL(3, 1) NOT NULL DEFAULT 0,
  hours INT NOT NULL DEFAULT 0,
  description TEXT,
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  deleted_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_institution_code (institution_id, code),
  KEY idx_institution (institution_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 课后评价
CREATE TABLE IF NOT EXISTS evaluations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NOT NULL COMMENT '评价老师',
  stars TINYINT NOT NULL COMMENT '1~5 星',
  remark VARCHAR(500) DEFAULT NULL,
  eval_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_student_date (student_id, eval_date),
  KEY idx_institution (institution_id),
  KEY idx_teacher (teacher_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 教室
CREATE TABLE IF NOT EXISTS classrooms (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  name VARCHAR(50) NOT NULL,
  capacity TINYINT UNSIGNED NOT NULL DEFAULT 8 COMMENT '班级容量（最大学员数）',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_institution_name (institution_id, name),
  KEY idx_institution (institution_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 固定班次（每周重复的小班课）
CREATE TABLE IF NOT EXISTS schedules (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED DEFAULT NULL COMMENT '老师（关联用户，可为空）',
  teacher_name VARCHAR(50) DEFAULT NULL COMMENT '老师姓名（直接填写，可空）',
  course_id INT UNSIGNED NOT NULL,
  room_id INT UNSIGNED NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL COMMENT '1=周一 ... 7=周日',
  start_time VARCHAR(5) NOT NULL COMMENT 'HH:mm',
  end_time VARCHAR(5) NOT NULL COMMENT 'HH:mm',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=启用 0=停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_institution (institution_id),
  KEY idx_teacher (teacher_id),
  KEY idx_room (room_id),
  KEY idx_course (course_id),
  KEY idx_weekday (weekday)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 班次学员
CREATE TABLE IF NOT EXISTS schedule_students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  schedule_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_schedule_student (schedule_id, student_id),
  KEY idx_schedule (schedule_id),
  KEY idx_student (student_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 上课记录（每周考勤归档）
CREATE TABLE IF NOT EXISTS lessons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  schedule_id INT UNSIGNED NOT NULL,
  lesson_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5) NOT NULL,
  teacher_name VARCHAR(50) DEFAULT NULL COMMENT '实际老师（快照，可改）',
  room_name VARCHAR(50) DEFAULT NULL COMMENT '实际教室（快照，可改）',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1=已上课 0=临时停课',
  remark VARCHAR(255) DEFAULT NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_schedule_date (schedule_id, lesson_date),
  KEY idx_institution (institution_id),
  KEY idx_date (lesson_date),
  KEY idx_created_by (created_by)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 学员考勤明细
CREATE TABLE IF NOT EXISTS lesson_attendance (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lesson_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'present' COMMENT 'present=出勤 absent=请假',
  remark VARCHAR(255) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_lesson_student (lesson_id, student_id),
  KEY idx_lesson (lesson_id),
  KEY idx_student (student_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 角色权限配置（按角色 × 模块 × 操作控制访问）
CREATE TABLE IF NOT EXISTS role_permissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role VARCHAR(50) NOT NULL COMMENT 'principal / sales / teacher（super_admin 恒为全权限，不落库）',
  module VARCHAR(50) NOT NULL COMMENT '模块编码，见后端 constants/permissions.js',
  action VARCHAR(20) NOT NULL COMMENT 'view / create / edit / delete',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_role_module_action (role, module, action),
  KEY idx_role (role)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
