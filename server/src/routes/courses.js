import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';

const router = Router();
router.use(authRequired);

function resolveInstitution(req, query) {
  if (req.user.role === 'super_admin') {
    const id = Number(query.institution_id);
    return Number.isInteger(id) ? id : null;
  }
  return req.user.institution_id;
}

router.get('/', requirePermission('courses', 'view'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const keyword = String(req.query.keyword || '').trim();
    const rawStatus = req.query.status;
    const status = rawStatus === undefined || rawStatus === '' ? null : Number(rawStatus);
    const institutionId = resolveInstitution(req, req.query);

    const where = ['c.deleted_at IS NULL'];
    const params = [];
    if (institutionId) {
      where.push('c.institution_id = ?');
      params.push(institutionId);
    }
    if (keyword) {
      where.push('(c.name LIKE ? OR c.code LIKE ? OR c.teacher LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    if (status !== null) {
      where.push('c.status = ?');
      params.push(status);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM courses c ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT c.id, c.institution_id, c.name, c.code, c.teacher, c.credit, c.hours,
              c.description, c.status, c.created_at, c.updated_at,
              i.name AS institution_name
       FROM courses c
       LEFT JOIN institutions i ON i.id = c.institution_id
       ${whereSql}
       ORDER BY c.id DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: rows, total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.get('/all', requirePermission('courses', 'view'), async (req, res, next) => {
  try {
    const institutionId = resolveInstitution(req, req.query);
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    const [rows] = await pool.execute(
      `SELECT id, name, code FROM courses
       WHERE institution_id = ? AND status = 1 AND deleted_at IS NULL
       ORDER BY id ASC`,
      [institutionId],
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('courses', 'create'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const institutionId = resolveInstitution(req, body);
    const course = {
      name: String(body.name || '').trim(),
      code: String(body.code || '').trim(),
      teacher: String(body.teacher || '').trim(),
      credit: Number(body.credit) || 0,
      hours: Number(body.hours) || 0,
      description: String(body.description || '').trim(),
      status: Number(body.status) === 0 ? 0 : 1,
    };

    if (!institutionId) return fail(res, 400, '缺少机构参数');
    if (!course.name) return fail(res, 400, '课程名称不能为空');
    if (!course.code) return fail(res, 400, '课程代码不能为空');

    const [existing] = await pool.execute(
      'SELECT id, deleted_at FROM courses WHERE institution_id = ? AND code = ?',
      [institutionId, course.code],
    );
    if (existing.length > 0) {
      if (existing[0].deleted_at === null) {
        return fail(res, 400, '该机构下课程代码已存在');
      }
      // 同 code 的旧记录已被软删除：复活并更新为新填内容，避免唯一索引冲突
      await pool.execute(
        `UPDATE courses
         SET deleted_at = NULL, name = ?, teacher = ?, credit = ?, hours = ?, description = ?, status = ?
         WHERE id = ?`,
        [course.name, course.teacher, course.credit, course.hours, course.description, course.status, existing[0].id],
      );
      return ok(res, { id: existing[0].id }, '新增成功');
    }

    const [result] = await pool.execute(
      `INSERT INTO courses (institution_id, name, code, teacher, credit, hours, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [institutionId, course.name, course.code, course.teacher, course.credit, course.hours, course.description, course.status],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

async function loadCourseForScope(req, id) {
  const [rows] = await pool.execute(
    'SELECT id, institution_id FROM courses WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  if (rows.length === 0) return null;
  const course = rows[0];
  if (req.user.role === 'super_admin') return course;
  if (course.institution_id !== req.user.institution_id) return null;
  return course;
}

router.put('/:id', requirePermission('courses', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的课程 ID');
    const course = await loadCourseForScope(req, id);
    if (!course) return fail(res, 404, '课程不存在');

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      fields.name = String(body.name).trim();
      if (!fields.name) return fail(res, 400, '课程名称不能为空');
    }
    if (body.code !== undefined) {
      fields.code = String(body.code).trim();
      if (!fields.code) return fail(res, 400, '课程代码不能为空');
      const [dup] = await pool.execute(
        'SELECT id FROM courses WHERE institution_id = ? AND code = ? AND id <> ?',
        [course.institution_id, fields.code, id],
      );
      if (dup.length > 0) return fail(res, 400, '该机构下课程代码已存在');
    }
    if (body.teacher !== undefined) fields.teacher = String(body.teacher).trim();
    if (body.credit !== undefined) fields.credit = Number(body.credit) || 0;
    if (body.hours !== undefined) fields.hours = Number(body.hours) || 0;
    if (body.description !== undefined) fields.description = String(body.description).trim();
    if (body.status !== undefined) fields.status = Number(body.status) === 0 ? 0 : 1;

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE courses SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('courses', 'delete'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的课程 ID');
    const course = await loadCourseForScope(req, id);
    if (!course) return fail(res, 404, '课程不存在');

    await pool.execute('UPDATE courses SET deleted_at = NOW() WHERE id = ?', [id]);
    ok(res, null, '删除成功');
  } catch (err) {
    next(err);
  }
});

export default router;
