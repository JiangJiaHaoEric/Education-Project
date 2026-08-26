import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';

const router = Router();
router.use(authRequired);

router.get('/', requirePermission('dict', 'view'), async (req, res, next) => {
  try {
    const typeCode = String(req.query.typeCode || '').trim();
    const where = ['enabled = 1'];
    const params = [];
    if (typeCode) {
      where.push('type_code = ?');
      params.push(typeCode);
    }
    const [rows] = await pool.query(
      `SELECT id, type_code, item_key, item_value, sort, enabled
       FROM sys_dict
       WHERE ${where.join(' AND ')}
       ORDER BY type_code ASC, sort ASC, id ASC`,
      params,
    );
    if (typeCode) {
      ok(res, rows);
    } else {
      const grouped = {};
      for (const row of rows) {
        if (!grouped[row.type_code]) grouped[row.type_code] = [];
        grouped[row.type_code].push({
          id: row.id,
          item_key: row.item_key,
          item_value: row.item_value,
          sort: row.sort,
        });
      }
      ok(res, grouped);
    }
  } catch (err) {
    next(err);
  }
});

router.get('/all', requirePermission('dict', 'view'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, type_code, item_key, item_value, sort, enabled FROM sys_dict ORDER BY type_code ASC, sort ASC, id ASC',
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('dict', 'create'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const typeCode = String(body.type_code || '').trim();
    const itemKey = String(body.item_key || '').trim();
    const itemValue = String(body.item_value || '').trim();
    const sort = Number(body.sort) || 0;
    const enabled = Number(body.enabled) === 0 ? 0 : 1;

    if (!typeCode || !itemKey || !itemValue) {
      return fail(res, 400, '类型、键、值不能为空');
    }
    const [dup] = await pool.execute(
      'SELECT id FROM sys_dict WHERE type_code = ? AND item_key = ?',
      [typeCode, itemKey],
    );
    if (dup.length > 0) return fail(res, 400, '该字典项已存在');

    const [result] = await pool.execute(
      'INSERT INTO sys_dict (type_code, item_key, item_value, sort, enabled) VALUES (?, ?, ?, ?, ?)',
      [typeCode, itemKey, itemValue, sort, enabled],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('dict', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的字典项 ID');
    const body = req.body || {};
    const fields = {};
    if (body.type_code !== undefined) fields.type_code = String(body.type_code).trim();
    if (body.item_key !== undefined) fields.item_key = String(body.item_key).trim();
    if (body.item_value !== undefined) {
      fields.item_value = String(body.item_value).trim();
      if (!fields.item_value) return fail(res, 400, '字典值不能为空');
    }
    if (body.sort !== undefined) fields.sort = Number(body.sort) || 0;
    if (body.enabled !== undefined) fields.enabled = Number(body.enabled) === 0 ? 0 : 1;

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    const [result] = await pool.execute(
      `UPDATE sys_dict SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    if (result.affectedRows === 0) return fail(res, 404, '字典项不存在');
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('dict', 'delete'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的字典项 ID');
    const [result] = await pool.execute('DELETE FROM sys_dict WHERE id = ?', [id]);
    if (result.affectedRows === 0) return fail(res, 404, '字典项不存在');
    ok(res, null, '删除成功');
  } catch (err) {
    next(err);
  }
});

export default router;
