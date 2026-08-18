-- 示例学员（依赖 users 中 id=4 张老师、id=3 销售小李）
INSERT INTO students (id, institution_id, name, parent_phone, teacher_id, created_by, remark) VALUES
(1, 1, '小明', '13900000001', 4, 3, '数学基础较好'),
(2, 1, '小红', '13900000002', 4, 3, ''),
(3, 1, '小刚', '13900000003', 4, 3, '英语口语弱')
ON DUPLICATE KEY UPDATE name = VALUES(name), parent_phone = VALUES(parent_phone), teacher_id = VALUES(teacher_id);

-- 示例报名记录
INSERT INTO student_courses (institution_id, student_id, course_id, status, pay_amount, pay_time, pay_method) VALUES
(1, 1, 1, '在读', 2600.00, '2026-07-01 10:00:00', 'wechat'),
(1, 1, 2, '在读', 1800.00, '2026-07-01 10:05:00', 'wechat'),
(1, 2, 2, '在读', 1800.00, '2026-07-10 14:30:00', 'alipay'),
(1, 2, 5, '停课', 1200.00, '2026-07-10 14:35:00', 'alipay'),
(1, 3, 2, '在读', 1800.00, '2026-08-01 09:00:00', 'cash')
ON DUPLICATE KEY UPDATE status = VALUES(status), pay_amount = VALUES(pay_amount), pay_method = VALUES(pay_method);

-- 示例线索（归属销售小李 id=3）
INSERT INTO leads (institution_id, name, phone, source, status, owner_id, intent_course, remark) VALUES
(1, '小丽', '13700000001', 'dianping', 'pending', 3, '数据结构', '咨询暑期班'),
(1, '小华', '13700000002', 'referral', 'following', 3, '高等数学', '由小红家长推荐'),
(1, '小宇', '13700000003', 'walkin', 'enrolled', 3, '大学英语', '已报名待建档'),
(1, '小峰', '13700000004', 'cross', 'lost', 3, '', '价格未谈拢'),
(1, '小雅', '13700000005', 'ad', 'pending', NULL, '少儿编程', '线上广告，待分配'),
(1, '小泽', '13700000006', 'walkin', 'pending', NULL, '数学培优', '前台登记，待分配')
ON DUPLICATE KEY UPDATE status = VALUES(status), remark = VALUES(remark);

-- 示例评价（老师 id=4）
INSERT INTO evaluations (institution_id, student_id, teacher_id, stars, remark, eval_date) VALUES
(1, 1, 4, 5, '课堂表现很好，主动回答问题', '2026-08-14'),
(1, 2, 4, 4, '专注度有提升，作业完成认真', '2026-08-14')
ON DUPLICATE KEY UPDATE stars = VALUES(stars), remark = VALUES(remark);
