import { Router } from 'express';
import { pool } from '../db.js';
import { ok, fail } from '../utils/response.js';
import { authRequired } from '../middleware/auth.js';
import { clearPermissionCache, loadRolePermissionSets } from '../middleware/permission.js';
import {
  ACTION_LABELS,
  DEFAULT_PERMISSIONS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  PERMISSION_ROLES,
  SUPER_ADMIN_ONLY_MODULES,
} from '../constants/permissions.js';

const router = Router();
router.use(authRequired);

function isSuperAdmin(req) {
  return req.user.role === 'super_admin';
}

// 当前用户拥有的权限键列表（'module:action'），登录后前端据此控制菜单与操作
router.get('/my', async (req, res, next) => {
  try {
    if (isSuperAdmin(req)) {
      const keys = PERMISSION_MODULES.flatMap((m) =>
        PERMISSION_ACTIONS.map((a) => `${m.module}:${a}`),
      );
      return ok(res, keys);
    }
    const sets = await loadRolePermissionSets();
    const roleSet = sets[req.user.role] || new Set();
    return ok(res, [...roleSet]);
  } catch (err) {
    next(err);
  }
});

// 元信息（模块/操作/角色），权限配置页渲染用
router.get('/meta', async (req, res, next) => {
  if (!isSuperAdmin(req)) return fail(res, 403, '无权限执行此操作');
  ok(res, {
    modules: PERMISSION_MODULES,
    actions: PERMISSION_ACTIONS.map((action) => ({ action, label: ACTION_LABELS[action] })),
    roles: PERMISSION_ROLES,
  });
});

// 完整权限矩阵（超级管理员为派生全权限，供展示）
router.get('/', async (req, res, next) => {
  if (!isSuperAdmin(req)) return fail(res, 403, '无权限执行此操作');
  try {
    const sets = await loadRolePermissionSets();
    const matrix = {};
    for (const role of PERMISSION_ROLES) {
      matrix[role] = {};
      const roleSet = sets[role] || new Set();
      for (const { module } of PERMISSION_MODULES) {
        matrix[role][module] = PERMISSION_ACTIONS.filter((a) => roleSet.has(`${module}:${a}`));
      }
    }
    matrix.super_admin = {};
    for (const { module } of PERMISSION_MODULES) {
      matrix.super_admin[module] = [...PERMISSION_ACTIONS];
    }
    ok(res, matrix);
  } catch (err) {
    next(err);
  }
});

async function replacePermissions(conn, payload) {
  const list = Array.isArray(payload?.permissions) ? payload.permissions : [];
  const validModules = new Set(PERMISSION_MODULES.map((m) => m.module));
  const validActions = new Set(PERMISSION_ACTIONS);
  const rows = [];
  for (const item of list) {
    const role = String(item.role || '');
    if (!PERMISSION_ROLES.includes(role)) {
      return { status: 400, message: `无效的角色：${role || '空'}` };
    }
    if (!item.modules || typeof item.modules !== 'object' || Array.isArray(item.modules)) {
      return { status: 400, message: `角色 ${role} 的模块配置无效` };
    }
    for (const [module, actions] of Object.entries(item.modules)) {
      if (!validModules.has(module)) return { status: 400, message: `无效的模块：${module}` };
      if (SUPER_ADMIN_ONLY_MODULES.includes(module) && actions.length > 0) {
        return { status: 400, message: `${module} 仅超级管理员可用` };
      }
      if (!Array.isArray(actions)) {
        return { status: 400, message: `模块 ${module} 的操作配置无效` };
      }
      for (const action of actions) {
        if (!validActions.has(action)) return { status: 400, message: `无效的操作：${action}` };
        rows.push([role, module, action]);
      }
    }
  }
  for (const role of PERMISSION_ROLES) {
    await conn.execute('DELETE FROM role_permissions WHERE role = ?', [role]);
  }
  if (rows.length > 0) {
    const values = rows.map(() => '(?, ?, ?)').join(', ');
    await conn.execute(
      `INSERT INTO role_permissions (role, module, action) VALUES ${values}`,
      rows.flat(),
    );
  }
  return null;
}

// 批量保存权限矩阵（整体替换）
router.put('/', async (req, res, next) => {
  if (!isSuperAdmin(req)) return fail(res, 403, '无权限执行此操作');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const error = await replacePermissions(conn, req.body);
    if (error) {
      await conn.rollback();
      return fail(res, error.status, error.message);
    }
    await conn.commit();
    clearPermissionCache();
    ok(res, null, '权限已保存');
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// 恢复默认权限
router.post('/reset', async (req, res, next) => {
  if (!isSuperAdmin(req)) return fail(res, 403, '无权限执行此操作');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const role of PERMISSION_ROLES) {
      await conn.execute('DELETE FROM role_permissions WHERE role = ?', [role]);
    }
    const rows = [];
    for (const [role, modules] of Object.entries(DEFAULT_PERMISSIONS)) {
      for (const [module, actions] of Object.entries(modules)) {
        for (const action of actions) rows.push([role, module, action]);
      }
    }
    if (rows.length > 0) {
      const values = rows.map(() => '(?, ?, ?)').join(', ');
      await conn.execute(
        `INSERT INTO role_permissions (role, module, action) VALUES ${values}`,
        rows.flat(),
      );
    }
    await conn.commit();
    clearPermissionCache();
    ok(res, null, '已恢复默认权限');
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

export default router;
