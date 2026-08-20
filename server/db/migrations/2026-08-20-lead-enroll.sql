-- 线索报名：报名记录补充签约销售、渠道来源，并按报名时间建索引（二期月签约报表按 pay_time 统计）
ALTER TABLE student_courses
  ADD COLUMN sign_sales_id INT UNSIGNED DEFAULT NULL COMMENT '签约销售' AFTER pay_method,
  ADD COLUMN channel VARCHAR(50) DEFAULT NULL COMMENT '渠道来源（字典 lead_source）' AFTER sign_sales_id,
  ADD KEY idx_pay_time (pay_time),
  ADD KEY idx_sign_sales (sign_sales_id);
