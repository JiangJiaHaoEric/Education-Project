import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';

const router = Router();
router.use(authRequired);

router.get('/', requirePermission('evaluations', 'view'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const studentId = Number(req.query.studentId);
    const teacherId = Number(req.query.teacherId);
    const institutionId =
      req.user.role === 'super_admin' ? Number(req.query.institutionId) : req.user.institution_id;

    const where = [];
    const params = [];
    if (req.user.role === 'teacher') {
      where.push('s.teacher_id = ?');
      params.push(req.user.id);
    } else if (institutionId) {
      where.push('e.institution_id = ?');
      params.push(institutionId);
    }
    if (Number.isInteger(studentId)) {
      where.push('e.student_id = ?');
      params.push(studentId);
    }
    if (Number.isInteger(teacherId)) {
      where.push('e.teacher_id = ?');
      params.push(teacherId);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM evaluations e
       JOIN students s ON s.id = e.student_id
       ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT e.id, e.student_id, e.teacher_id, e.stars, e.remark, e.eval_date, e.created_at,
              s.name AS student_name, t.name AS teacher_name
       FROM evaluations e
       JOIN students s ON s.id = e.student_id
       LEFT JOIN users t ON t.id = e.teacher_id
       ${whereSql}
       ORDER BY e.eval_date DESC, e.id DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: rows, total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

// 打评价前选择自己名下学员；仅对具备“新增评价”权限的角色开放
router.get('/students', requirePermission('evaluations', 'create'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.id, s.name, s.parent_phone
       FROM students s
       WHERE s.deleted_at IS NULL AND s.teacher_id = ?
       ORDER BY s.name ASC`,
      [req.user.id],
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('evaluations', 'create'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const studentId = Number(body.student_id);
    const stars = Number(body.stars);
    const remark = String(body.remark || '').trim();
    const evalDate = String(body.eval_date || new Date().toISOString().slice(0, 10)).trim();

    if (!Number.isInteger(studentId)) return fail(res, 400, '请选择学员');
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return fail(res, 400, '评分须为 1~5 星');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(evalDate)) return fail(res, 400, '评价日期格式不正确');

    const [students] = await pool.execute(
      'SELECT id, institution_id, teacher_id FROM students WHERE id = ? AND deleted_at IS NULL',
      [studentId],
    );
    if (students.length === 0) return fail(res, 404, '学员不存在');
    const student = students[0];
    if (student.teacher_id !== req.user.id) return fail(res, 403, '只能给自己教的学生打评价');

    const [dup] = await pool.execute(
      'SELECT id FROM evaluations WHERE student_id = ? AND eval_date = ?',
      [studentId, evalDate],
    );
    if (dup.length > 0) return fail(res, 400, '该学员当天已有评价');

    const [result] = await pool.execute(
      `INSERT INTO evaluations (institution_id, student_id, teacher_id, stars, remark, eval_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [student.institution_id, studentId, req.user.id, stars, remark, evalDate],
    );
    ok(res, { id: result.insertId }, '评价成功');
  } catch (err) {
    next(err);
  }
});

export default router;
