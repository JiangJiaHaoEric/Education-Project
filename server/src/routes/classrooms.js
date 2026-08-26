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

router.get('/', requirePermission('classrooms', 'view'), async (req, res, next) => {
  try {
    const institutionId = resolveInstitution(req, req.query);
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    const [rows] = await pool.execute(
      'SELECT id, institution_id, name, capacity, status FROM classrooms WHERE institution_id = ? AND status = 1 ORDER BY id ASC',
      [institutionId],
    );
    ok(res, rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('classrooms', 'create'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const institutionId = resolveInstitution(req, body);
    const name = String(body.name || '').trim();
    const capacity = Math.min(50, Math.max(1, Number(body.capacity) || 8));
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    if (!name) return fail(res, 400, '教室名称不能为空');

    const [dup] = await pool.execute(
      'SELECT id FROM classrooms WHERE institution_id = ? AND name = ?',
      [institutionId, name],
    );
    if (dup.length > 0) return fail(res, 400, '该机构下教室名称已存在');

    const [result] = await pool.execute(
      'INSERT INTO classrooms (institution_id, name, capacity, status) VALUES (?, ?, ?, 1)',
      [institutionId, name, capacity],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

async function loadRoomForScope(req, id) {
  const [rows] = await pool.execute(
    'SELECT id, institution_id FROM classrooms WHERE id = ? AND status = 1',
    [id],
  );
  if (rows.length === 0) return null;
  if (req.user.role === 'super_admin') return rows[0];
  if (rows[0].institution_id !== req.user.institution_id) return null;
  return rows[0];
}

router.put('/:id', requirePermission('classrooms', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的教室 ID');
    const room = await loadRoomForScope(req, id);
    if (!room) return fail(res, 404, '教室不存在');

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return fail(res, 400, '教室名称不能为空');
      const [dup] = await pool.execute(
        'SELECT id FROM classrooms WHERE institution_id = ? AND name = ? AND id <> ?',
        [room.institution_id, name, id],
      );
      if (dup.length > 0) return fail(res, 400, '该机构下教室名称已存在');
      fields.name = name;
    }
    if (body.capacity !== undefined) fields.capacity = Math.min(50, Math.max(1, Number(body.capacity) || 8));
    if (body.status !== undefined) fields.status = Number(body.status) === 0 ? 0 : 1;

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE classrooms SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('classrooms', 'delete'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的教室 ID');
    const room = await loadRoomForScope(req, id);
    if (!room) return fail(res, 404, '教室不存在');

    const [used] = await pool.execute(
      'SELECT id FROM schedules WHERE room_id = ? AND status = 1 LIMIT 1',
      [id],
    );
    if (used.length > 0) return fail(res, 400, '该教室已有排课，不能删除');

    await pool.execute('UPDATE classrooms SET status = 0 WHERE id = ?', [id]);
    ok(res, null, '已停用该教室');
  } catch (err) {
    next(err);
  }
});

export default router;
