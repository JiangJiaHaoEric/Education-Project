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

async function resolveOwner(ownerId, institutionId) {
  if (!Number.isInteger(ownerId)) return null;
  const [rows] = await pool.execute(
    'SELECT id FROM users WHERE id = ? AND role = ? AND status = 1 AND institution_id = ?',
    [ownerId, 'sales', institutionId],
  );
  return rows.length > 0 ? rows[0] : null;
}

async function canManageLead(req, id) {
  const [rows] = await pool.execute(
    'SELECT id, institution_id, owner_id FROM leads WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  if (rows.length === 0) return { lead: null, allowed: false };
  const lead = rows[0];
  if (req.user.role === 'super_admin') return { lead, allowed: true };
  if (lead.institution_id !== req.user.institution_id) return { lead, allowed: false };
  if (req.user.role === 'sales' && lead.owner_id !== req.user.id) return { lead, allowed: false };
  if (!['sales', 'principal'].includes(req.user.role)) return { lead, allowed: false };
  return { lead, allowed: true };
}

router.get('/', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const keyword = String(req.query.keyword || '').trim();
    const status = String(req.query.status || '').trim();
    const source = String(req.query.source || '').trim();
    const unassigned = String(req.query.unassigned || '') === '1';
    const institutionId = resolveInstitution(req, req.query);

    const where = ['l.deleted_at IS NULL'];
    const params = [];
    if (req.user.role === 'sales') {
      where.push('l.owner_id = ?');
      params.push(req.user.id);
    }
    if (unassigned) {
      where.push('l.owner_id IS NULL');
    }
    if (institutionId) {
      where.push('l.institution_id = ?');
      params.push(institutionId);
    }
    if (keyword) {
      where.push('(l.name LIKE ? OR l.phone LIKE ?)');
      const like = `%${keyword}%`;
      params.push(like, like);
    }
    if (status) {
      where.push('l.status = ?');
      params.push(status);
    }
    if (source) {
      where.push('l.source = ?');
      params.push(source);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM leads l ${whereSql}`,
      params,
    );
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT l.id, l.institution_id, l.name, l.phone, l.source, l.status, l.owner_id,
              l.intent_course, l.remark, l.created_at, l.updated_at,
              u.name AS owner_name
       FROM leads l
       LEFT JOIN users u ON u.id = l.owner_id
       ${whereSql}
       ORDER BY l.id DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    ok(res, { list: rows, total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const institutionId = resolveInstitution(req, body);
    const lead = {
      name: String(body.name || '').trim(),
      phone: String(body.phone || '').trim(),
      source: String(body.source || '').trim(),
      status: String(body.status || 'pending').trim(),
      intent_course: String(body.intent_course || '').trim(),
      remark: String(body.remark || '').trim(),
      owner_id: null,
    };

    if (!institutionId) return fail(res, 400, '缺少机构参数');
    if (!lead.name || !lead.phone) return fail(res, 400, '姓名和联系电话不能为空');
    if (!lead.source) return fail(res, 400, '请选择线索来源');
    if (lead.status !== 'pending' && lead.status !== 'following' && lead.status !== 'enrolled' && lead.status !== 'lost') {
      return fail(res, 400, '无效的线索状态');
    }

    if (req.user.role === 'sales') {
      lead.owner_id = req.user.id;
    } else if (body.owner_id !== undefined && body.owner_id !== null && body.owner_id !== '') {
      const ownerId = Number(body.owner_id);
      if (!Number.isInteger(ownerId)) return fail(res, 400, '无效的跟进销售');
      const owner = await resolveOwner(ownerId, institutionId);
      if (!owner) return fail(res, 400, '跟进销售必须是本机构启用状态的销售');
      lead.owner_id = ownerId;
    }

    const [result] = await pool.execute(
      `INSERT INTO leads (institution_id, name, phone, source, status, owner_id, intent_course, remark)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [institutionId, lead.name, lead.phone, lead.source, lead.status, lead.owner_id, lead.intent_course, lead.remark],
    );
    ok(res, { id: result.insertId }, '新增成功');
  } catch (err) {
    next(err);
  }
});

router.post('/assign', requireRole('super_admin', 'principal'), async (req, res, next) => {
  try {
    const rawIds = Array.isArray(req.body && req.body.ids) ? req.body.ids : [];
    const ids = [...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id)))];
    const ownerId = Number(req.body && req.body.owner_id);
    if (ids.length === 0) return fail(res, 400, '请选择要分配的线索');
    if (!Number.isInteger(ownerId)) return fail(res, 400, '请选择分配人');

    const [ownerRows] = await pool.execute(
      'SELECT id, institution_id FROM users WHERE id = ? AND role = ? AND status = 1',
      [ownerId, 'sales'],
    );
    if (ownerRows.length === 0) return fail(res, 400, '分配人必须是启用状态的销售');
    const owner = ownerRows[0];
    if (req.user.role === 'principal' && owner.institution_id !== req.user.institution_id) {
      return fail(res, 403, '只能将线索分配给本机构的销售');
    }
    if (!owner.institution_id) return fail(res, 400, '该销售未归属任何机构，无法分配');

    const placeholders = ids.map(() => '?').join(', ');
    const where = ['deleted_at IS NULL', 'owner_id IS NULL', `id IN (${placeholders})`];
    const params = [...ids];
    if (req.user.role === 'principal') {
      where.push('institution_id = ?');
      params.push(req.user.institution_id);
    } else {
      where.push('institution_id = ?');
      params.push(owner.institution_id);
    }

    const [result] = await pool.execute(
      `UPDATE leads SET owner_id = ? WHERE ${where.join(' AND ')}`,
      [ownerId, ...params],
    );
    ok(
      res,
      { updated: result.affectedRows },
      result.affectedRows > 0 ? `已分配 ${result.affectedRows} 条线索` : '没有可分配的线索',
    );
  } catch (err) {
    next(err);
  }
});

router.post('/enroll', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const body = req.body || {};
    const rawIds = Array.isArray(body.ids) ? body.ids : [];
    const ids = [...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id)))];
    const courseId = Number(body.course_id);
    const teacherId = Number(body.teacher_id);
    const signSalesId = Number(body.sign_sales_id);
    const payAmount = Number(body.pay_amount) || 0;
    const payMethod = String(body.pay_method || '').trim();
    const channel = String(body.channel || '').trim();
    const payTime =
      body.pay_time || new Date().toISOString().slice(0, 19).replace('T', ' ');

    if (ids.length === 0) return fail(res, 400, '请选择要报名的线索');
    if (!Number.isInteger(courseId)) return fail(res, 400, '请选择报名课程');
    if (!Number.isInteger(teacherId)) return fail(res, 400, '请选择老师');
    if (!Number.isInteger(signSalesId)) return fail(res, 400, '请选择签约销售');
    if (!payMethod) return fail(res, 400, '请选择缴费方式');
    if (!channel) return fail(res, 400, '请选择渠道来源');
    if (payAmount < 0) return fail(res, 400, '费用不能为负数');

    await conn.beginTransaction();

    const placeholders = ids.map(() => '?').join(', ');
    const leadWhere = ['deleted_at IS NULL', "status <> 'enrolled'", `id IN (${placeholders})`];
    const leadParams = [...ids];
    if (req.user.role === 'sales') {
      leadWhere.push('owner_id = ?');
      leadParams.push(req.user.id);
    }
    const [leadRows] = await conn.query(
      `SELECT id, institution_id, name, phone, remark FROM leads WHERE ${leadWhere.join(' AND ')}`,
      leadParams,
    );
    if (leadRows.length !== ids.length) {
      await conn.rollback();
      return fail(res, 400, '所选线索中包含已报名、已删除或无权限操作的线索，请刷新后重试');
    }

    const institutions = new Set(leadRows.map((l) => l.institution_id));
    if (institutions.size !== 1) {
      await conn.rollback();
      return fail(res, 400, '所选线索必须属于同一机构');
    }
    const institutionId = leadRows[0].institution_id;
    if (req.user.role !== 'super_admin' && institutionId !== req.user.institution_id) {
      await conn.rollback();
      return fail(res, 403, '只能为本机构的线索报名');
    }

    const [courseRows] = await conn.execute(
      'SELECT id FROM courses WHERE id = ? AND institution_id = ? AND status = 1 AND deleted_at IS NULL',
      [courseId, institutionId],
    );
    if (courseRows.length === 0) {
      await conn.rollback();
      return fail(res, 400, '课程不存在、已停用或不属于该机构');
    }
    const [teacherRows] = await conn.execute(
      'SELECT id FROM users WHERE id = ? AND role = ? AND status = 1 AND institution_id = ?',
      [teacherId, 'teacher', institutionId],
    );
    if (teacherRows.length === 0) {
      await conn.rollback();
      return fail(res, 400, '老师不存在或不属于该机构');
    }
    const [salesRows] = await conn.execute(
      'SELECT id FROM users WHERE id = ? AND role = ? AND status = 1 AND institution_id = ?',
      [signSalesId, 'sales', institutionId],
    );
    if (salesRows.length === 0) {
      await conn.rollback();
      return fail(res, 400, '签约销售必须是本机构启用状态的销售');
    }

    const createdBy = req.user.role === 'super_admin' ? signSalesId : req.user.id;
    let created = 0;
    for (const lead of leadRows) {
      const [studentResult] = await conn.execute(
        `INSERT INTO students (institution_id, name, parent_phone, teacher_id, created_by, remark)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [institutionId, lead.name, lead.phone, teacherId, createdBy, lead.remark || ''],
      );
      await conn.execute(
        `INSERT INTO student_courses
           (institution_id, student_id, course_id, status, pay_amount, pay_time, pay_method, sign_sales_id, channel)
         VALUES (?, ?, ?, '在读', ?, ?, ?, ?, ?)`,
        [institutionId, studentResult.insertId, courseId, payAmount, payTime, payMethod, signSalesId, channel],
      );
      await conn.execute("UPDATE leads SET status = 'enrolled' WHERE id = ?", [lead.id]);
      created += 1;
    }

    await conn.commit();
    ok(res, { created }, `已为 ${created} 条线索完成报名`);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.put('/:id', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的线索 ID');
    const { lead, allowed } = await canManageLead(req, id);
    if (!lead) return fail(res, 404, '线索不存在');
    if (!allowed) return fail(res, 403, '只能操作自己名下的线索');

    const body = req.body || {};
    const fields = {};
    if (body.name !== undefined) {
      fields.name = String(body.name).trim();
      if (!fields.name) return fail(res, 400, '姓名不能为空');
    }
    if (body.phone !== undefined) {
      fields.phone = String(body.phone).trim();
      if (!fields.phone) return fail(res, 400, '联系电话不能为空');
    }
    if (body.source !== undefined) {
      fields.source = String(body.source).trim();
      if (!fields.source) return fail(res, 400, '请选择线索来源');
    }
    if (body.status !== undefined) {
      const status = String(body.status).trim();
      if (!['pending', 'following', 'enrolled', 'lost'].includes(status)) {
        return fail(res, 400, '无效的线索状态');
      }
      fields.status = status;
    }
    if (body.intent_course !== undefined) fields.intent_course = String(body.intent_course).trim();
    if (body.remark !== undefined) fields.remark = String(body.remark).trim();

    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length === 0) return fail(res, 400, '没有需要更新的字段');
    await pool.execute(
      `UPDATE leads SET ${sets.join(', ')} WHERE id = ?`,
      [...Object.values(fields), id],
    );
    ok(res, null, '更新成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('super_admin', 'principal', 'sales'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的线索 ID');
    const { lead, allowed } = await canManageLead(req, id);
    if (!lead) return fail(res, 404, '线索不存在');
    if (!allowed) return fail(res, 403, '只能操作自己名下的线索');

    await pool.execute('UPDATE leads SET deleted_at = NOW() WHERE id = ?', [id]);
    ok(res, null, '删除成功');
  } catch (err) {
    next(err);
  }
});

export default router;
