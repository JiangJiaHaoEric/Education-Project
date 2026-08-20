# EduManage 教育管理系统

前端：Vue 3 + TypeScript + Ant Design Vue + Vite + Pinia + Vue Router

后端：Node.js + Express + MySQL（mysql2）

当前模块：登录（JWT + 四角色）、机构管理、账号管理、数据字典、线索管理、学员管理（多课程报名 + 缴费）、课程管理、课后评价（星级 + 备注）

角色说明：

| 角色 | 账号 | 密码 | 说明 |
| --- | --- | --- | --- |
| 超级管理员 | admin | admin123 | 平台方，管理全部机构，配置数据字典与权限 |
| 校长 | principal | 123456 | 可操作本机构所有界面 |
| 销售 | sales | 123456 | 管理自己名下的线索，可查看本机构全部学员 |
| 老师 | teacher | 123456 | 给自己教的学生打课后评价 |

## 目录结构

```
EduManage/
├─ frontend/            # 前端
│  └─ src/
│     ├─ api/           # axios 封装与接口（auth/institutions/users/dict/leads/students/courses/evaluations）
│     ├─ router/        # 路由与登录/角色守卫
│     ├─ stores/        # Pinia（登录状态）
│     ├─ views/         # 登录 / 布局 / 机构 / 账号 / 字典 / 线索 / 学员 / 课程 / 评价
│     └─ types/         # TS 类型定义
├─ server/              # 后端
│  ├─ src/
│  │  ├─ routes/        # 各模块接口（机构/账号/字典/线索/学员/课程/评价）
│  │  ├─ middleware/    # JWT 鉴权、错误处理
│  │  └─ ...
│  ├─ db/               # 建表 SQL、字典/示例数据、演示数据
│  ├─ scripts/          # 初始化数据库脚本
│  └─ .env              # 数据库等配置
└─ package.json         # 根命令（pnpm --dir ...）
```

## 环境要求

- Node.js >= 18（本机验证使用 Node 24）
- MySQL >= 5.7（或 MySQL 8.x）
- pnpm（或 npm）

## 快速开始

### 1. 配置并初始化数据库

安装并启动 MySQL 后，复制 `server/.env.example` 为 `server/.env`，修改数据库账号密码：

```bash
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的密码
DB_NAME=edumanage
```

初始化数据库（自动建库建表、写入字典、示例机构/课程/学员/线索/评价和四类演示账号）：

```bash
pnpm init-db        # 等价于 cd server && pnpm init-db
```

> 表结构有变更时使用 `pnpm init-db --reset` 重建开发库（会清空当前数据）。

### 2. 安装依赖

```bash
pnpm --dir server install
pnpm --dir frontend install
```

> 若使用 pnpm 10/11 且提示 `Ignored build scripts`，运行 `pnpm --dir frontend approve-builds` 并允许 `esbuild`、`core-js`。

### 3. 启动

两个终端分别运行：

```bash
pnpm dev:server       # 后端 http://localhost:3000
pnpm dev:web          # 前端 http://localhost:5173
```

打开 http://localhost:5173 使用 `admin / admin123` 登录。

## 接口一览

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 登录，返回 token | 否 |
| GET | `/api/auth/me` | 获取当前用户信息 | 是 |
| GET/POST | `/api/institutions` | 机构列表 / 新增（仅超管） | 是 |
| PUT | `/api/institutions/:id` | 更新机构（仅超管） | 是 |
| GET/POST | `/api/users` | 账号列表 / 新增（超管全部，校长本机构） | 是 |
| PUT/DELETE | `/api/users/:id` | 更新 / 停用账号 | 是 |
| GET | `/api/dict` | 数据字典（所有角色可读） | 是 |
| POST/PUT/DELETE | `/api/dict` `/api/dict/:id` | 字典项维护（仅超管） | 是 |
| GET/POST | `/api/leads` | 线索列表（销售仅自己）/ 新增 | 是 |
| PUT/DELETE | `/api/leads/:id` | 更新 / 删除线索（软删除） | 是 |
| POST | `/api/leads/enroll` | 线索批量报名（自动建档学员，仅未报名线索） | 是 |
| GET/POST | `/api/students` | 学员列表 / 建档（含报名缴费） | 是 |
| PUT/DELETE | `/api/students/:id` | 更新 / 删除学员（软删除） | 是 |
| POST/PUT/DELETE | `/api/students/:id/courses` | 添加 / 更新 / 删除报名记录 | 是 |
| GET/POST | `/api/courses` | 课程分页列表 / 新增（校长、超管） | 是 |
| PUT/DELETE | `/api/courses/:id` | 更新 / 删除课程（软删除） | 是 |
| GET/POST | `/api/evaluations` | 评价列表 / 老师打评价（一天一个学员一条） | 是 |

统一响应格式：`{ code, message, data }`，`code = 0` 表示成功。

## 生产构建

```bash
pnpm --dir frontend build      # 产物在 frontend/dist
pnpm --dir server start        # 生产模式启动后端
```

## 说明

- 前端开发环境通过 Vite 代理 `/api` 到 `http://localhost:3000`，无需处理跨域。
- JWT 密钥与有效期在 `server/.env` 中配置，请勿将默认密钥用于生产。
- 多租户：所有业务表带 `institution_id`，后端按角色与机构过滤数据（销售仅见自己的线索、老师仅见自己的学员）。
- 删除学员/线索/课程采用软删除（`deleted_at`），数据可追溯。
- 学员可报名多门课程，每门课的报名记录独立维护缴费与状态（在读/停课/结业），学员整体状态由报名记录汇总。
