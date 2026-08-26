-- 机构（固定 id=1，供示例账号与示例数据使用）
INSERT INTO institutions (id, name, contact_name, contact_phone, status) VALUES
(1, '示例教育机构', '王校长', '13800000001', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), contact_name = VALUES(contact_name), contact_phone = VALUES(contact_phone), status = VALUES(status);

-- 数据字典
INSERT INTO sys_dict (type_code, item_key, item_value, sort, enabled) VALUES
('lead_source', 'walkin', '地推拉访', 1, 1),
('lead_source', 'cross', '异业收集', 2, 1),
('lead_source', 'dianping', '大众点评', 3, 1),
('lead_source', 'referral', '在读推荐', 4, 1),
('lead_source', 'direct', '直访上门', 5, 1),
('lead_status', 'pending', '待跟进', 1, 1),
('lead_status', 'following', '已跟进', 2, 1),
('lead_status', 'enrolled', '已报名', 3, 1),
('lead_status', 'lost', '已流失', 4, 1),
('student_status', 'studying', '在读', 1, 1),
('student_status', 'paused', '停课', 2, 1),
('student_status', 'graduated', '结业', 3, 1),
('pay_method', 'cash', '现金', 1, 1),
('pay_method', 'wechat', '微信', 2, 1),
('pay_method', 'alipay', '支付宝', 3, 1),
('pay_method', 'card', '刷卡', 4, 1)
ON DUPLICATE KEY UPDATE item_value = VALUES(item_value), sort = VALUES(sort), enabled = VALUES(enabled);

-- 示例课程（机构 1）
INSERT INTO courses (institution_id, name, code, teacher, credit, hours, description, status) VALUES
(1, '高等数学', 'MATH101', '张老师', 4.0, 64, '大学基础数学课程', 1),
(1, '大学英语', 'ENG101', '李老师', 3.0, 48, '大学英语基础课程', 1),
(1, '数据结构', 'CS201', '王老师', 4.0, 64, '计算机科学核心课程', 1),
(1, '操作系统', 'CS301', '赵老师', 3.5, 56, '计算机系统核心课程', 1),
(1, '线性代数', 'MATH201', '孙老师', 3.0, 48, '线性代数基础课程', 0)
ON DUPLICATE KEY UPDATE name = VALUES(name), teacher = VALUES(teacher), status = VALUES(status);

-- 示例教室（机构 1，6 间，每间 8 人）
INSERT INTO classrooms (institution_id, name, capacity, status) VALUES
(1, '教室1', 8, 1),
(1, '教室2', 8, 1),
(1, '教室3', 8, 1),
(1, '教室4', 8, 1),
(1, '教室5', 8, 1),
(1, '教室6', 8, 1)
ON DUPLICATE KEY UPDATE capacity = VALUES(capacity), status = VALUES(status);

-- 默认角色权限（校长/销售/老师；超级管理员恒为全权限，不落库）
INSERT INTO role_permissions (role, module, action) VALUES
('principal', 'users', 'view'),
('principal', 'users', 'create'),
('principal', 'users', 'edit'),
('principal', 'users', 'delete'),
('principal', 'dict', 'view'),
('principal', 'leads', 'view'),
('principal', 'leads', 'create'),
('principal', 'leads', 'edit'),
('principal', 'leads', 'delete'),
('principal', 'students', 'view'),
('principal', 'students', 'create'),
('principal', 'students', 'edit'),
('principal', 'students', 'delete'),
('principal', 'courses', 'view'),
('principal', 'courses', 'create'),
('principal', 'courses', 'edit'),
('principal', 'courses', 'delete'),
('principal', 'classrooms', 'view'),
('principal', 'classrooms', 'create'),
('principal', 'classrooms', 'edit'),
('principal', 'classrooms', 'delete'),
('principal', 'schedules', 'view'),
('principal', 'schedules', 'create'),
('principal', 'schedules', 'edit'),
('principal', 'schedules', 'delete'),
('principal', 'lessons', 'view'),
('principal', 'lessons', 'create'),
('principal', 'lessons', 'edit'),
('principal', 'lessons', 'delete'),
('principal', 'evaluations', 'view'),
('sales', 'dict', 'view'),
('sales', 'leads', 'view'),
('sales', 'leads', 'create'),
('sales', 'leads', 'edit'),
('sales', 'leads', 'delete'),
('sales', 'students', 'view'),
('sales', 'students', 'create'),
('sales', 'students', 'edit'),
('sales', 'students', 'delete'),
('sales', 'courses', 'view'),
('sales', 'evaluations', 'view'),
('teacher', 'dict', 'view'),
('teacher', 'students', 'view'),
('teacher', 'courses', 'view'),
('teacher', 'classrooms', 'view'),
('teacher', 'schedules', 'view'),
('teacher', 'lessons', 'view'),
('teacher', 'lessons', 'create'),
('teacher', 'lessons', 'edit'),
('teacher', 'evaluations', 'view'),
('teacher', 'evaluations', 'create')
ON DUPLICATE KEY UPDATE action = VALUES(action);
