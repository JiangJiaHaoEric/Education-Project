import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';

const router = Router();
router.use(authRequired);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ATTENDANCE_STATUS = ['present', 'absent'];

function resolveInstitution(req, query) {
  if (req.user.role === 'super_admin') {
    const id = Number(query.institution_id);
    return Number.isInteger(id) ? id : null;
  }
  return req.user.institution_id;
}

async function loadScheduleForScope(req, id) {
  const [rows] = await pool.execute(
    `SELECT s.*, COALESCE(u.name, s.teacher_name) AS teacher_display, r.name AS room_display
     FROM schedules s
     LEFT JOIN users u ON u.id = s.teacher_id
     LEFT JOIN classrooms r ON r.id = s.room_id
     WHERE s.id = ? AND s.status = 1`,
    [id],
  );
  if (rows.length === 0) return null;
  const schedule = rows[0];
  if (req.user.role === 'super_admin') return schedule;
  if (schedule.institution_id !== req.user.institution_id) return null;
  return schedule;
}

async function loadLessonForScope(req, id) {
  const [rows] = await pool.execute(
    'SELECT id, institution_id, schedule_id FROM lessons WHERE id = ?',
    [id],
  );
  if (rows.length === 0) return null;
  const lesson = rows[0];
  if (req.user.role === 'super_admin') return lesson;
  if (lesson.institution_id !== req.user.institution_id) return null;
  return lesson;
}

router.get('/', requirePermission('lessons', 'view'), async (req, res, next) => {
  try {
    const institutionId = resolveInstitution(req, req.query);
    if (!institutionId) return fail(res, 400, '缺少机构参数');
    const scheduleId = Number(req.query.schedule_id);
    const withStudents = String(req.query.with_students || '') === '1';
    const where = ['l.institution_id = ?'];
    const params = [institutionId];
    if (Number.isInteger(scheduleId)) {
      where.push('l.schedule_id = ?');
      params.push(scheduleId);
    }
    if (req.query.date_from && DATE_RE.test(String(req.query.date_from))) {
      where.push('l.lesson_date >= ?');
      params.push(String(req.query.date_from));
    }
    if (req.query.date_to && DATE_RE.test(String(req.query.date_to))) {
      where.push('l.lesson_date <= ?');
      params.push(String(req.query.date_to));
    }
    const [rows] = await pool.query(
      `SELECT l.id, l.institution_id, l.schedule_id, DATE_FORMAT(l.lesson_date, '%Y-%m-%d') AS lesson_date, l.start_time, l.end_time,
              l.teacher_name, l.room_name, l.status, l.remark, l.created_by, l.created_at,
              c.name AS course_name, c.code AS course_code,
              (SELECT COUNT(*) FROM lesson_attendance la WHERE la.lesson_id = l.id) AS student_count,
              (SELECT COUNT(*) FROM lesson_attendance la WHERE la.lesson_id = l.id AND la.status = 'present') AS present_count
       FROM lessons l
       JOIN schedules s ON s.id = l.schedule_id
       JOIN courses c ON c.id = s.course_id
       WHERE ${where.join(' AND ')}
       ORDER BY l.lesson_date DESC, l.id DESC`,
      params,
    );
    let list = rows;
    if (withStudents && rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const [attRows] = await pool.query(
        `SELECT la.lesson_id, la.student_id, st.name, la.status
         FROM lesson_attendance la
         JOIN students st ON st.id = la.student_id
         WHERE la.lesson_id IN (?) AND st.deleted_at IS NULL
         ORDER BY la.id ASC`,
        [ids],
      );
      const map = new Map(rows.map((r) => [r.id, []]));
      for (const a of attRows) {
        if (map.has(a.lesson_id)) {
          map.get(a.lesson_id).push({ id: a.student_id, name: a.name, status: a.status });
        }
      }
      list = rows.map((r) => ({ ...r, students: map.get(r.id) || [] }));
    }
    ok(res, { list });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('lessons', 'create'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const body = req.body || {};
    const scheduleId = Number(body.schedule_id);
    const lessonDate = String(body.lesson_date || '').trim();
    const status = Number(body.status) === 0 ? 0 : 1;
    const remark = String(body.remark || '').trim();
    if (!Number.isInteger(scheduleId)) return fail(res, 400, '无效的班次 ID');
    if (!DATE_RE.test(lessonDate)) return fail(res, 400, '无效的日期格式');
    const schedule = await loadScheduleForScope(req, scheduleId);
    if (!schedule) return fail(res, 404, '班次不存在或已停用');

    await conn.beginTransaction();
    const [dup] = await conn.execute(
      'SELECT id FROM lessons WHERE schedule_id = ? AND lesson_date = ?',
      [scheduleId, lessonDate],
    );
    if (dup.length > 0) {
      await conn.rollback();
      return fail(res, 400, '该班次当天已有上课记录');
    }

    const teacherName = String(body.teacher_name || '').trim() || schedule.teacher_display || '';
    const roomName = String(body.room_name || '').trim() || schedule.room_display || '';
    const [result] = await conn.execute(
      `INSERT INTO lessons (institution_id, schedule_id, lesson_date, start_time, end_time,
                            teacher_name, room_name, status, remark, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        schedule.institution_id,
        scheduleId,
        lessonDate,
        schedule.start_time,
        schedule.end_time,
        teacherName,
        roomName,
        status,
        remark,
        req.user.id,
      ],
    );
    const lessonId = result.insertId;

    if (status === 1) {
      const [students] = await conn.query(
        `SELECT st.id FROM schedule_students ss
         JOIN students st ON st.id = ss.student_id
         WHERE ss.schedule_id = ? AND st.deleted_at IS NULL
         ORDER BY ss.id ASC`,
        [scheduleId],
      );
      if (students.length > 0) {
        await conn.query(
          'INSERT INTO lesson_attendance (lesson_id, student_id, status) VALUES ?',
          [students.map((s) => [lessonId, s.id, 'present'])],
        );
      }
    }
    await conn.commit();
    ok(res, { id: lessonId }, status === 0 ? '已登记临时停课' : '考勤已创建');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的上课记录 ID');
    const lesson = await loadLessonForScope(req, id);
    if (!lesson) return fail(res, 404, '上课记录不存在');

    const [[meta]] = await pool.query(
      `SELECT l.id, l.institution_id, l.schedule_id, DATE_FORMAT(l.lesson_date, '%Y-%m-%d') AS lesson_date,
              l.start_time, l.end_time, l.teacher_name, l.room_name, l.status, l.remark,
              l.created_by, l.created_at, l.updated_at,
              c.name AS course_name, c.code AS course_code,
              (SELECT COUNT(*) FROM lesson_attendance la WHERE la.lesson_id = l.id) AS student_count,
              (SELECT COUNT(*) FROM lesson_attendance la WHERE la.lesson_id = l.id AND la.status = 'present') AS present_count
       FROM lessons l
       JOIN schedules s ON s.id = l.schedule_id
       JOIN courses c ON c.id = s.course_id
       WHERE l.id = ?`,
      [id],
    );
    const [students] = await pool.query(
      `SELECT la.student_id AS id, st.name, la.status, la.remark
       FROM lesson_attendance la
       JOIN students st ON st.id = la.student_id
       WHERE la.lesson_id = ?
       ORDER BY la.id ASC`,
      [id],
    );
    ok(res, { ...meta, students });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('lessons', 'edit'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的上课记录 ID');
    const lesson = await loadLessonForScope(req, id);
    if (!lesson) return fail(res, 404, '上课记录不存在');

    const body = req.body || {};
    const fields = {};
    if (body.teacher_name !== undefined) fields.teacher_name = String(body.teacher_name).trim();
    if (body.room_name !== undefined) fields.room_name = String(body.room_name).trim();
    if (body.remark !== undefined) fields.remark = String(body.remark).trim();
    if (body.status !== undefined) fields.status = Number(body.status) === 0 ? 0 : 1;
    if (body.lesson_date !== undefined) {
      const d = String(body.lesson_date).trim();
      if (!DATE_RE.test(d)) return fail(res, 400, '无效的日期格式');
      fields.lesson_date = d;
    }

    await conn.beginTransaction();
    if (fields.lesson_date) {
      const [dup] = await conn.execute(
        'SELECT id FROM lessons WHERE schedule_id = ? AND lesson_date = ? AND id <> ?',
        [lesson.schedule_id, fields.lesson_date, id],
      );
      if (dup.length > 0) {
        await conn.rollback();
        return fail(res, 400, '该班次当天已有上课记录');
      }
    }
    const sets = Object.keys(fields).map((key) => `${key} = ?`);
    if (sets.length > 0) {
      await conn.execute(`UPDATE lessons SET ${sets.join(', ')} WHERE id = ?`, [...Object.values(fields), id]);
    }

    const [[cur]] = await conn.execute('SELECT status FROM lessons WHERE id = ?', [id]);
    if (cur.status === 0) {
      await conn.execute('DELETE FROM lesson_attendance WHERE lesson_id = ?', [id]);
    } else {
      const [[{ count }]] = await conn.query(
        'SELECT COUNT(*) AS count FROM lesson_attendance WHERE lesson_id = ?',
        [id],
      );
      if (count === 0) {
        const [students] = await conn.query(
          `SELECT st.id FROM schedule_students ss
           JOIN students st ON st.id = ss.student_id
           WHERE ss.schedule_id = ? AND st.deleted_at IS NULL
           ORDER BY ss.id ASC`,
          [lesson.schedule_id],
        );
        if (students.length > 0) {
          await conn.query(
            'INSERT INTO lesson_attendance (lesson_id, student_id, status) VALUES ?',
            [students.map((s) => [id, s.id, 'present'])],
          );
        }
      }
    }
    await conn.commit();
    ok(res, null, '更新成功');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.put('/:id/attendance', requirePermission('lessons', 'edit'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的上课记录 ID');
    const lesson = await loadLessonForScope(req, id);
    if (!lesson) return fail(res, 404, '上课记录不存在');

    const items = Array.isArray(req.body && req.body.items) ? req.body.items : [];
    if (items.length === 0) return fail(res, 400, '缺少考勤数据');

    const [members] = await pool.query(
      `SELECT ss.student_id FROM schedule_students ss
       JOIN students st ON st.id = ss.student_id
       WHERE ss.schedule_id = ? AND st.deleted_at IS NULL`,
      [lesson.schedule_id],
    );
    const allowed = new Set(members.map((m) => m.student_id));

    const values = [];
    for (const item of items) {
      const studentId = Number(item.student_id);
      const status = String(item.status || 'present').trim();
      if (!Number.isInteger(studentId) || !allowed.has(studentId)) {
        return fail(res, 400, '学员不属于该班次');
      }
      if (!ATTENDANCE_STATUS.includes(status)) return fail(res, 400, '无效的考勤状态');
      values.push([id, studentId, status, String(item.remark || '').trim()]);
    }
    await pool.query(
      `INSERT INTO lesson_attendance (lesson_id, student_id, status, remark)
       VALUES ?
       ON DUPLICATE KEY UPDATE status = VALUES(status), remark = VALUES(remark)`,
      [values],
    );
    ok(res, null, '考勤已保存');
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('lessons', 'delete'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, '无效的上课记录 ID');
    const lesson = await loadLessonForScope(req, id);
    if (!lesson) return fail(res, 404, '上课记录不存在');

    await conn.beginTransaction();
    await conn.execute('DELETE FROM lesson_attendance WHERE lesson_id = ?', [id]);
    await conn.execute('DELETE FROM lessons WHERE id = ?', [id]);
    await conn.commit();
    ok(res, null, '已删除');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

export default router;
