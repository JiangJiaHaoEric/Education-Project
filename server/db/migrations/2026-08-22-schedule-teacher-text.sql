-- 排课班次的老师允许直接填写姓名，也可不填
ALTER TABLE schedules
  MODIFY COLUMN teacher_id INT UNSIGNED DEFAULT NULL COMMENT '老师（关联用户，可为空）',
  ADD COLUMN teacher_name VARCHAR(50) DEFAULT NULL COMMENT '老师姓名（直接填写，可空）' AFTER teacher_id;
