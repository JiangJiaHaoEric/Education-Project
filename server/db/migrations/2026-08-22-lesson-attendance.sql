-- 每周考勤归档：上课记录 + 学员考勤明细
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
