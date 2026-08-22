-- 排课模块：教室、固定班次、班次学员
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

-- 示例机构 6 间教室
INSERT INTO classrooms (institution_id, name, capacity, status) VALUES
(1, '教室1', 8, 1),
(1, '教室2', 8, 1),
(1, '教室3', 8, 1),
(1, '教室4', 8, 1),
(1, '教室5', 8, 1),
(1, '教室6', 8, 1)
ON DUPLICATE KEY UPDATE capacity = VALUES(capacity), status = VALUES(status);
