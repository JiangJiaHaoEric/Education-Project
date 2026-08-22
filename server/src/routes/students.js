import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authRequired);

function resolveInstitution(req, query) {
  if (req.user.role === 'super_admin') {
    const id = Number(query.institution_id);
    return Number.isInteger(id) ? id : null;
  }
  return req.user.institution_id;
}

async function canManageStudent(req, id) {
  const [rows] = await pool.execute(
    'SELECT id, institution_id, created_by FROM students WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  if (rows.length === 0) return { student: null, allowed: false };
  const student = rows[0];
  if (req.user.role === 'super_admin') return { student, allowed: true };
  if (student.institution_id !== req.user.institution_id) return { student, allowed: false };
  if (req.user.role === 'sales' && student.created_by !== req.user.id) return { student, allowed: false };
  if (!['sales', 'principal', 'teacher'].includes(req.user.role)) return { student, allowed: false };
  if (req.user.role === 'teacher') {
    const [t] = await pool.execute('SELECT id FROM students WHERE id = ? AND teacher_id = ?', [id, req.user.id]);
    if (t.length === 0) return { student, allowed: false };
  }
  return { student, allowed: true };
}

async function attachEnrollments(rows) {
  if (rows.length === 0) return rows;
  const ids = rows.map((r) => r.id);
  const [enrolls] = await pool.query(
    `SELECT sc.id, sc.student_id, sc.course_id, sc.status, sc.pay_amount, sc.pay_time, sc.pay_method,
            c.name AS course_name, c.code AS course_code
     FROM student_courses sc
     JOIN courses c ON c.id = sc.course_id
     WHERE sc.student_id IN (?)`,
    [ids],
  );
  const map = new Map(rows.map((r) => [r.id, []]));
  for (const e of enrolls) {
    if (map.has(e.student_id)) map.get(e.student_id).push(e);
  }
  return rows.map((r) => ({ ...r, enrollments: map.get(r.id) || [] }));
}

router.get('/', requireRole('super_admin', 'principal', 'sales', 'teacher'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const keyword = String(req.query.keyword || '').trim();
    const teacherId = Number(req.query.teacherId);
    const courseId = Number(req.query.courseId);
    const status = String(req.query.status || '').trim();
    const allStudents = String(req.query.all_students || '') === '1';
    const institutionId = resolveInstitution(req, req.query);

    const where = ['s.deleted_at IS NULL'];
    const params = [];
    if (req.user.role === 'teacher' && !allStudents) {
      where.push('s.teacher_id = ?');
      params.push(req.user.id);
    } else if (institutionId) {
      where.push('s.institution_id = ?');
      params.push(institutionId);
    }
    if (keyword) {
      where.push('(s.name LIKE ? OR s.parent_phone LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like);
    }
    if (Number.isInteger(teacherId)) {
      where.push('s.teacher_id = ?');
      params.push(teacherId);
    }
    if (Number.isInteger(courseId)) {
      where.push('EXISTS (SELECT 1 FROM student_courses sc WHERE sc.student_id = s.id AND sc.course_id = ?)');
      params.push(courseId);
    }
    if (status && ['studying', 'paused', 'graduated'].includes(status)) {
      const statusValue = status === 'studying' ? '在读' : status === 'paused' ? '停课' : '结业';
      where.push('EXISTS (SELECT 1 FROM student_courses sc2 WHERE sc2.student_id = s.id AND sc2.status = ?)');
      params.push(statusValue);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM students s ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT s.id, s.institution_id, s.name, s.parent_phone, s.teacher_id, s.created_by, s.remark,
              s.created_at, s.updated_at,
              t.name AS teacher_name, u.name AS created_by_name
       FROM students s
       LEFT JOIN users t ON t.id = s.teacher_id
       LEFT JOIN users u ON u.id = s.created_by
       ${whereSql}
       ORDER BY s.id DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: await attachEnrollments(rows), total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const body = req.body || {};
    const institutionId = resolveInstitution(req, body);
    const student = {
      name: String(body.name || '').trim(),
      parent_phone: String(body.parent_phone || '').trim(),
      teacher_id: Number(body.teacher_id),
      remark: String(body.remark || '').trim(),
      course_id: Number(body.course_id),
      pay_amount: Number(body.pay_amount) || 0,
      pay_time: body.pay_time || new Date().toISOString().slice(0, 19).replace('T', ' '),
      pay_method: String(body.pay_method || '').trim(),
      status: String(body.status || 'studying').trim(),
    };

    if (!institutionId) return fail(res, 400, '缺少机构参数');
    if (!student.name || !student.parent_phone) return fail(res, 400, '姓名和家长电话不能为空');
    if (!Number.isInteger(student.teacher_id)) return fail(res, 400, '请选择指定老师');
    if (!Number.isInteger(student.course_id)) return fail(res, 400, '请选择报名课程');
    if (!student.pay_method) return fail(res, 400, '请选择缴费方式');

    await conn.beginTransaction();
    const [result] = await conn.execute(
      `INSERT INTO students (institution_id, name, parent_phone, teacher_id, created_by, remark)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [institutionId, student.name, student.parent_phone, student.teacher_id, req.user.id, student.remark],
    );
    const studentId = result.insertId;
    await conn.execute(
      `INSERT INTO student_courses (institution_id, student_id, course_id, status, pay_amount, pay_time, pay_method)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [institutionId, studentId, student.course_id, student.status === 'paused' ? '停课' : student.status === 'graduated' ? '结业' : '在读', student.pay_amount, student.pay_time, student.pay_method],
    );
    await conn.commit();
    ok(res, { id: studentId }, '建档成功');
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return fail(res, 400, '该学员已报名此课程');
    next(err);
  } finally {
    conn.release();
  }
});

router.post('/:id/courses', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的学员 ID');
    const { student, allowed } = await canManageStudent(req, id);
    if (!student) return fail(res, 404, '学员不存在');
    if (!allowed) return fail(res, 403, '只能操作自己建档的学员');

    const body = req.body || {};
    const courseId = Number(body.course_id);
    const payAmount = Number(body.pay_amount) || 0;
    const payTime = body.pay_time || new Date().toISOString().slice(0, 19).replace('T', ' ');
    const payMethod = String(body.pay_method || '').trim();
    const status = String(body.status || 'studying').trim();

    if (!Number.isInteger(courseId)) return fail(res, 400, '请选择课程');
    if (!payMethod) return fail(res, 400, '请选择缴费方式');

    const [dup] = await pool.execute(
      'SELECT id FROM student_courses WHERE student_id = ? AND course_id = ?',
      [id, courseId],
    );
    if (dup.length > 0) return fail(res, 400, '该学员已报名此课程');

    await pool.execute(
      `INSERT INTO student_courses (institution_id, student_id, course_id, status, pay_amount, pay_time, pay_method)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [student.institution_id, id, courseId, status === 'paused' ? '停课' : status === 'graduated' ? '结业' : '在读', payAmount, payTime, payMethod],
    );
    ok(res, null, '报名成功');
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的学员 ID');
    const { student, allowed } = await canManageStudent(req, id);
    if (!student) return fail(res, 404, '学员不存在');
    if (!allowed) return fail(res, 403, '只能操作自己建档的学员');

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      fields.name = String(body.name).trim();
      if (!fields.name) return fail(res, 400, '姓名不能为空');
    }
    if (body.parent_phone !== undefined) {
      fields.parent_phone = String(body.parent_phone).trim();
      if (!fields.parent_phone) return fail(res, 400, '家长电话不能为空');
    }
    if (body.teacher_id !== undefined) {
      const teacherId = Number(body.teacher_id);
      if (!Number.isInteger(teacherId)) return fail(res, 400, '请选择指定老师');
      fields.teacher_id = teacherId;
    }
    if (body.remark !== undefined) fields.remark = String(body.remark).trim();

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE students SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.put('/:id/courses/:enrollId', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const enrollId = Number(req.params.enrollId);
    if (!Number.isInteger(id) || !Number.isInteger(enrollId)) return fail(res, 400, '无效的参数');
    const { student, allowed } = await canManageStudent(req, id);
    if (!student) return fail(res, 404, '学员不存在');
    if (!allowed) return fail(res, 403, '只能操作自己建档的学员');

    const [exist] = await pool.execute(
      'SELECT id FROM student_courses WHERE id = ? AND student_id = ?',
      [enrollId, id],
    );
    if (exist.length === 0) return fail(res, 404, '报名记录不存在');

    const body = req.body || {};
    const fields = {};
    if (body.status !== undefined) {
      const status = String(body.status).trim();
      if (!['studying', 'paused', 'graduated'].includes(status)) return fail(res, 400, '无效的状态');
      fields.status = status === 'studying' ? '在读' : status === 'paused' ? '停课' : '结业';
    }
    if (body.pay_amount !== undefined) fields.pay_amount = Number(body.pay_amount) || 0;
    if (body.pay_time !== undefined) fields.pay_time = body.pay_time;
    if (body.pay_method !== undefined) {
      fields.pay_method = String(body.pay_method).trim();
      if (!fields.pay_method) return fail(res, 400, '请选择缴费方式');
    }

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE student_courses SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), enrollId],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的学员 ID');
    const { student, allowed } = await canManageStudent(req, id);
    if (!student) return fail(res, 404, '学员不存在');
    if (!allowed) return fail(res, 403, '只能操作自己建档的学员');

    await pool.execute('UPDATE students SET deleted_at = NOW() WHERE id = ?', [id]);
    ok(res, null, '删除成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/courses/:enrollId', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const enrollId = Number(req.params.enrollId);
    if (!Number.isInteger(id) || !Number.isInteger(enrollId)) return fail(res, 400, '无效的参数');
    const { student, allowed } = await canManageStudent(req, id);
    if (!student) return fail(res, 404, '学员不存在');
    if (!allowed) return fail(res, 403, '只能操作自己建档的学员');

    const [result] = await pool.execute(
      'DELETE FROM student_courses WHERE id = ? AND student_id = ?',
      [enrollId, id],
    );
    if (result.affectedRows === 0) return fail(res, 404, '报名记录不存在');
    ok(res, null, '删除成功');
  } catch (err) {
    next(err);
  }
});

export default router;
