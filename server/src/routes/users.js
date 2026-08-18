import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authRequired);

const ALLOWED_ROLES = ['super_admin', 'principal', 'sales', 'teacher'];
const INSTITUTION_ROLES = ['principal', 'sales', 'teacher'];

router.get('/', requireRole('super_admin', 'principal'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const keyword = String(req.query.keyword || '').trim();
    const roleFilter = String(req.query.role || '').trim();

    const where = [];
    const params = [];
    if (req.user.role === 'principal') {
      where.push('u.institution_id = ?');
      params.push(req.user.institution_id);
    } else if (req.query.institution_id) {
      where.push('u.institution_id = ?');
      params.push(Number(req.query.institution_id));
    }
    if (keyword) {
      where.push('(u.username LIKE ? OR u.name LIKE ? OR u.phone LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    if (roleFilter && ALLOWED_ROLES.includes(roleFilter)) {
      where.push('u.role = ?');
      params.push(roleFilter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.name, u.phone, u.role, u.institution_id,
              i.name AS institution_name, u.status, u.created_at
       FROM users u
       LEFT JOIN institutions i ON i.id = u.institution_id
       ${whereSql}
       ORDER BY u.id ASC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: rows, total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.get('/teachers', requireRole('super_admin', 'principal', 'sales', 'teacher'), async (req, res, next) => {
  try {
    const institutionId =
      req.user.role === 'super_admin' ? Number(req.query.institution_id) : req.user.institution_id;
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    const [rows] = await pool.execute(
      'SELECT id, name, phone FROM users WHERE role = ? AND institution_id = ? AND status = 1',
      ['teacher', institutionId],
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.get('/sales', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const institutionId =
      req.user.role === 'super_admin' ? Number(req.query.institution_id) : req.user.institution_id;
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    const [rows] = await pool.execute(
      'SELECT id, name, phone FROM users WHERE role = ? AND institution_id = ? AND status = 1',
      ['sales', institutionId],
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

function resolveInstitution(req, body) {
  if (req.user.role === 'super_admin') {
    const id = Number(body.institution_id);
    return Number.isInteger(id) ? id : null;
  }
  return req.user.institution_id;
}

router.post('/', requireRole('super_admin', 'principal'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const name = String(body.name || '').trim();
    const role = String(body.role || '').trim();
    const institutionId = resolveInstitution(req, body);

    if (!username || !password || !name) return fail(res, 400, '用户名、密码、姓名不能为空');
    if (!ALLOWED_ROLES.includes(role)) return fail(res, 400, '无效的角色');
    if (role === 'super_admin' && req.user.role !== 'super_admin') {
      return fail(res, 403, '只有超级管理员可以创建超级管理员');
    }
    if (INSTITUTION_ROLES.includes(role) && !institutionId) {
      return fail(res, 400, '该角色必须指定所属机构');
    }

    const [dup] = await pool.execute('SELECT id FROM users WHERE username = ?', [username]);
    if (dup.length > 0) return fail(res, 400, '用户名已存在');

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      `INSERT INTO users (username, password, name, phone, role, institution_id, status)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [username, passwordHash, name, String(body.phone || '').trim(), role, institutionId],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('super_admin', 'principal'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的用户 ID');

    const [exist] = await pool.execute('SELECT id, role, institution_id FROM users WHERE id = ?', [id]);
    if (exist.length === 0) return fail(res, 404, '用户不存在');
    if (req.user.role === 'principal') {
      if (exist[0].role === 'super_admin') return fail(res, 403, '无权操作超级管理员账号');
      if (exist[0].institution_id !== req.user.institution_id) {
        return fail(res, 403, '无权操作其他机构的账号');
      }
    }

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      fields.name = String(body.name).trim();
      if (!fields.name) return fail(res, 400, '姓名不能为空');
    }
    if (body.phone !== undefined) fields.phone = String(body.phone).trim();
    if (body.status !== undefined) fields.status = Number(body.status) === 0 ? 0 : 1;
    if (body.password) fields.password = await bcrypt.hash(String(body.password), 10);

    if (body.role !== undefined) {
      const role = String(body.role).trim();
      if (!ALLOWED_ROLES.includes(role)) return fail(res, 400, '无效的角色');
      if (req.user.role !== 'super_admin') {
        if (role === 'super_admin' || exist[0].role === 'super_admin') {
          return fail(res, 403, '无权变更超级管理员角色');
        }
      }
      fields.role = role;
    }
    if (body.institution_id !== undefined && req.user.role === 'super_admin') {
      const institutionId = Number(body.institution_id);
      if (!Number.isInteger(institutionId)) return fail(res, 400, '无效的机构');
      fields.institution_id = institutionId;
    }

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE users SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('super_admin', 'principal'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的用户 ID');

    const [exist] = await pool.execute('SELECT id, role, institution_id FROM users WHERE id = ?', [id]);
    if (exist.length === 0) return fail(res, 404, '用户不存在');
    if (req.user.role === 'principal') {
      if (exist[0].role === 'super_admin') return fail(res, 403, '无权操作超级管理员账号');
      if (exist[0].institution_id !== req.user.institution_id) {
        return fail(res, 403, '无权操作其他机构的账号');
      }
    }
    if (id === req.user.id) return fail(res, 400, '不能停用当前登录账号');

    await pool.execute('UPDATE users SET status = 0 WHERE id = ?', [id]);
    ok(res, null, '已停用该账号');
  } catch (err) {
    next(err);
  }
});

export default router;
