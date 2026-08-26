import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';

const router = Router();
router.use(authRequired);

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function resolveInstitution(req, query) {
  if (req.user.role === 'super_admin') {
    const id = Number(query.institution_id);
    return Number.isInteger(id) ? id : null;
  }
  return req.user.institution_id;
}

async function loadScheduleForScope(req, id) {
  const [rows] = await pool.execute(
    `SELECT s.*, r.capacity
     FROM schedules s
     JOIN classrooms r ON r.id = s.room_id
     WHERE s.id = ? AND s.status = 1`,
    [id],
  );
  if (rows.length === 0) return null;
  const schedule = rows[0];
  if (req.user.role === 'super_admin') return schedule;
  if (schedule.institution_id !== req.user.institution_id) return null;
  return schedule;
}

router.get('/', requirePermission('schedules', 'view'), async (req, res, next) => {
  try {
    const institutionId = resolveInstitution(req, req.query);
    if (!institutionId) return fail(res, 400, '缺少机构参数');

    const [rows] = await pool.query(
      `SELECT s.id, s.institution_id, s.teacher_id, s.course_id, s.room_id, s.weekday,
              s.start_time, s.end_time, s.status, s.created_at, s.updated_at,
              COALESCE(t.name, s.teacher_name) AS teacher_name,
              c.name AS course_name, r.name AS room_name, r.capacity
       FROM schedules s
       LEFT JOIN users t ON t.id = s.teacher_id
       JOIN courses c ON c.id = s.course_id
       JOIN classrooms r ON r.id = s.room_id
       WHERE s.institution_id = ? AND s.status = 1
       ORDER BY s.weekday ASC, s.start_time ASC, s.id ASC`,
      [institutionId],
    );

    const studentsMap = new Map();
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const [studentRows] = await pool.query(
        `SELECT ss.schedule_id, st.id AS student_id, st.name
         FROM schedule_students ss
         JOIN students st ON st.id = ss.student_id
         WHERE ss.schedule_id IN (?) AND st.deleted_at IS NULL
         ORDER BY ss.id ASC`,
        [ids],
      );
      for (const row of studentRows) {
        if (!studentsMap.has(row.schedule_id)) studentsMap.set(row.schedule_id, []);
        studentsMap.get(row.schedule_id).push({ id: row.student_id, name: row.name });
      }
    }

    const list = rows.map((r) => ({ ...r, students: studentsMap.get(r.id) || [] }));
    ok(res, { list });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('schedules', 'create'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const institutionId = resolveInstitution(req, body);
    const teacherId =
      body.teacher_id === undefined || body.teacher_id === null || body.teacher_id === ''
        ? null
        : Number(body.teacher_id);
    const teacherName = String(body.teacher_name || '').trim();
    const courseId = Number(body.course_id);
    const roomId = Number(body.room_id);
    const weekday = Number(body.weekday);
    const startTime = String(body.start_time || '').trim();
    const endTime = String(body.end_time || '').trim();

    if (!institutionId) return fail(res, 400, '缺少机构参数');
    if (!Number.isInteger(courseId) || !Number.isInteger(roomId)) {
      return fail(res, 400, '请选择课程和教室');
    }
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return fail(res, 400, '无效的星期');
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) return fail(res, 400, '无效的时间格式');
    if (startTime >= endTime) return fail(res, 400, '开始时间必须早于结束时间');

    if (teacherId !== null) {
      if (!Number.isInteger(teacherId)) return fail(res, 400, '老师参数无效');
      const [teacherRows] = await pool.execute(
        'SELECT id FROM users WHERE id = ? AND role = ? AND status = 1 AND institution_id = ?',
        [teacherId, 'teacher', institutionId],
      );
      if (teacherRows.length === 0) return fail(res, 400, '老师不存在或不属于该机构');

      const [teacherBusy] = await pool.execute(
        `SELECT id FROM schedules
         WHERE institution_id = ? AND teacher_id = ? AND weekday = ? AND status = 1
           AND start_time < ? AND end_time > ?
         LIMIT 1`,
        [institutionId, teacherId, weekday, endTime, startTime],
      );
      if (teacherBusy.length > 0) return fail(res, 400, '该老师该时段已有课，请换一个时段');
    }

    const [courseRows] = await pool.execute(
      'SELECT id FROM courses WHERE id = ? AND institution_id = ? AND status = 1 AND deleted_at IS NULL',
      [courseId, institutionId],
    );
    if (courseRows.length === 0) return fail(res, 400, '课程不存在、已停用或不属于该机构');

    const [roomRows] = await pool.execute(
      'SELECT id FROM classrooms WHERE id = ? AND institution_id = ? AND status = 1',
      [roomId, institutionId],
    );
    if (roomRows.length === 0) return fail(res, 400, '教室不存在或已停用');

    const [roomBusy] = await pool.execute(
      `SELECT id FROM schedules
       WHERE institution_id = ? AND room_id = ? AND weekday = ? AND status = 1
         AND start_time < ? AND end_time > ?
       LIMIT 1`,
      [institutionId, roomId, weekday, endTime, startTime],
    );
    if (roomBusy.length > 0) return fail(res, 400, '该教室该时段已被占用，请换一间教室');

    const [result] = await pool.execute(
      `INSERT INTO schedules (institution_id, teacher_id, teacher_name, course_id, room_id, weekday, start_time, end_time, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [institutionId, teacherId, teacherName || null, courseId, roomId, weekday, startTime, endTime],
    );
    ok(res, { id: result.insertId }, '创建成功');
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requirePermission('schedules', 'view'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的班次 ID');
    const schedule = await loadScheduleForScope(req, id);
    if (!schedule) return fail(res, 404, '班次不存在');

    const [meta] = await pool.query(
      `SELECT s.id, s.institution_id, s.teacher_id, s.course_id, s.room_id, s.weekday,
              s.start_time, s.end_time,
              COALESCE(t.name, s.teacher_name) AS teacher_name,
              c.name AS course_name, r.name AS room_name, r.capacity
       FROM schedules s
       LEFT JOIN users t ON t.id = s.teacher_id
       JOIN courses c ON c.id = s.course_id
       JOIN classrooms r ON r.id = s.room_id
       WHERE s.id = ?`,
      [id],
    );
    const [students] = await pool.query(
      `SELECT st.id, st.name
       FROM schedule_students ss
       JOIN students st ON st.id = ss.student_id
       WHERE ss.schedule_id = ? AND st.deleted_at IS NULL
       ORDER BY ss.id ASC`,
      [id],
    );
    ok(res, { ...meta[0], students });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/students', requirePermission('schedules', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const studentId = Number(req.body && req.body.student_id);
    if (!Number.isInteger(id) || !Number.isInteger(studentId)) return fail(res, 400, '无效的参数');
    const schedule = await loadScheduleForScope(req, id);
    if (!schedule) return fail(res, 404, '班次不存在');

    const [studentRows] = await pool.execute(
      'SELECT id FROM students WHERE id = ? AND institution_id = ? AND deleted_at IS NULL',
      [studentId, schedule.institution_id],
    );
    if (studentRows.length === 0) return fail(res, 400, '学员不存在或不属于该机构');

    const [dup] = await pool.execute(
      'SELECT id FROM schedule_students WHERE schedule_id = ? AND student_id = ?',
      [id, studentId],
    );
    if (dup.length > 0) return fail(res, 400, '该学员已在此班次中');

    const [[{ count }]] = await pool.query(
      'SELECT COUNT(*) AS count FROM schedule_students WHERE schedule_id = ?',
      [id],
    );
    if (count >= schedule.capacity) return fail(res, 400, `该班次最多 ${schedule.capacity} 人，已满员`);

    const [busy] = await pool.execute(
      `SELECT ss.id
       FROM schedule_students ss
       JOIN schedules s2 ON s2.id = ss.schedule_id
       WHERE ss.student_id = ? AND s2.institution_id = ? AND s2.status = 1
         AND s2.weekday = ? AND s2.start_time < ? AND s2.end_time > ? AND s2.id <> ?
       LIMIT 1`,
      [studentId, schedule.institution_id, schedule.weekday, schedule.end_time, schedule.start_time, id],
    );
    if (busy.length > 0) return fail(res, 400, '该学员该时段已有课，不能重复安排');

    await pool.execute(
      'INSERT INTO schedule_students (schedule_id, student_id) VALUES (?, ?)',
      [id, studentId],
    );
    ok(res, null, '添加成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/students/:studentId', requirePermission('schedules', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(id) || !Number.isInteger(studentId)) return fail(res, 400, '无效的参数');
    const schedule = await loadScheduleForScope(req, id);
    if (!schedule) return fail(res, 404, '班次不存在');

    const [result] = await pool.execute(
      'DELETE FROM schedule_students WHERE schedule_id = ? AND student_id = ?',
      [id, studentId],
    );
    if (result.affectedRows === 0) return fail(res, 404, '该学员不在班次中');
    ok(res, null, '移除成功');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('schedules', 'delete'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的班次 ID');
    const schedule = await loadScheduleForScope(req, id);
    if (!schedule) return fail(res, 404, '班次不存在');

    await conn.beginTransaction();
    await conn.execute('DELETE FROM schedule_students WHERE schedule_id = ?', [id]);
    await conn.execute('UPDATE schedules SET status = 0 WHERE id = ?', [id]);
    await conn.commit();
    ok(res, null, '删除成功');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

export default router;
