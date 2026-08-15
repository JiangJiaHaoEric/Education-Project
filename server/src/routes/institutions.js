import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authRequired, requireRole('super_admin'));

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const keyword = String(req.query.keyword || '').trim();

    const where = [];
    const params = [];
    if (keyword) {
      where.push('(name LIKE ? OR contact_name LIKE ? OR contact_phone LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM institutions ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT id, name, contact_name, contact_phone, status, created_at, updated_at
       FROM institutions ${whereSql}
       ORDER BY id DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: rows, total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.get('/all', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, status FROM institutions WHERE status = 1 ORDER BY id ASC',
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const institution = {
      name: String(body.name || '').trim(),
      contact_name: String(body.contact_name || '').trim(),
      contact_phone: String(body.contact_phone || '').trim(),
      status: Number(body.status) === 0 ? 0 : 1,
    };
    if (!institution.name) return fail(res, 400, '机构名称不能为空');

    const [result] = await pool.execute(
      'INSERT INTO institutions (name, contact_name, contact_phone, status) VALUES (?, ?, ?, ?)',
      [institution.name, institution.contact_name, institution.contact_phone, institution.status],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的机构 ID');

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      fields.name = String(body.name).trim();
      if (!fields.name) return fail(res, 400, '机构名称不能为空');
    }
    if (body.contact_name !== undefined) fields.contact_name = String(body.contact_name).trim();
    if (body.contact_phone !== undefined) fields.contact_phone = String(body.contact_phone).trim();
    if (body.status !== undefined) fields.status = Number(body.status) === 0 ? 0 : 1;

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    const [result] = await pool.execute(
      `UPDATE institutions SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    if (result.affectedRows === 0) return fail(res, 404, '机构不存在');
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

export default router;
