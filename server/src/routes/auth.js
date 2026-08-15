import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { config } from '../config.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return fail(res, 400, '请输入用户名和密码');
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.password, u.name, u.phone, u.role, u.institution_id,
              i.name AS institution_name
       FROM users u
       LEFT JOIN institutions i ON i.id = u.institution_id
       WHERE u.username = ? AND u.status = 1`,
      [username],
    );
    if (rows.length === 0) {
      return fail(res, 400, '用户名或密码错误');
    }

    const user = rows[0];
    const matched = await bcrypt.compare(password, user.password);
    if (!matched) {
      return fail(res, 400, '用户名或密码错误');
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, institution_id: user.institution_id },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn },
    );
    ok(res, {
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        phone: user.phone,
        role: user.role,
        institution_id: user.institution_id,
        institution_name: user.institution_name,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authRequired, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.name, u.phone, u.role, u.institution_id,
              i.name AS institution_name, u.created_at
       FROM users u
       LEFT JOIN institutions i ON i.id = u.institution_id
       WHERE u.id = ?`,
      [req.user.id],
    );
    if (rows.length === 0) {
      return fail(res, 401, '用户不存在');
    }
    ok(res, rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
