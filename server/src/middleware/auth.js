import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { fail } from '../utils/response.js';

export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    return fail(res, 401, '未登录或登录已过期');
  }
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    req.user = {
      id: payload.id,
      username: payload.username,
      role: payload.role,
      institution_id: payload.institution_id,
    };
    next();
  } catch {
    return fail(res, 401, '未登录或登录已过期');
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return fail(res, 401, '未登录或登录已过期');
    }
    if (!roles.includes(req.user.role)) {
      return fail(res, 403, '无权限执行此操作');
    }
    next();
  };
}
