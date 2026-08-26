import { pool } from '../db.js';
import { fail } from '../utils/response.js';

// 角色权限缓存：{ [role]: Set<'module:action'> }，配置变更后由 clearPermissionCache() 失效
let cache = null;

export async function loadRolePermissionSets() {
  if (cache) return cache;
  const [rows] = await pool.query('SELECT role, module, action FROM role_permissions');
  const sets = {};
  for (const row of rows) {
    if (!sets[row.role]) sets[row.role] = new Set();
    sets[row.role].add(`${row.module}:${row.action}`);
  }
  cache = sets;
  return cache;
}

export function clearPermissionCache() {
  cache = null;
}

// 模块 + 操作级鉴权；超级管理员恒为全权限
export function requirePermission(module, action) {
  return async (req, res, next) => {
    try {
      if (!req.user) return fail(res, 401, '未登录或登录已过期');
      if (req.user.role === 'super_admin') return next();
      const sets = await loadRolePermissionSets();
      const roleSet = sets[req.user.role];
      if (roleSet && roleSet.has(`${module}:${action}`)) return next();
      return fail(res, 403, '无权限执行此操作');
    } catch (err) {
      next(err);
    }
  };
}
