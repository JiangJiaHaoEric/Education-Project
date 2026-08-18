# iconfont 图标组件

从 iconfont.cn（阿里巴巴矢量图标库）抓取的一批教育管理场景图标，封装为 Vue 3 组件 `AppIcon`，已在 `src/main.ts` 中全局注册，模板里可直接使用，无需 import。

## 文件说明

- `frontend/src/assets/iconfont/index.ts` — 图标注册表（路径数据 + 元信息）
- `frontend/src/components/AppIcon.vue` — 通用图标组件

## 用法

```vue
<template>
  <AppIcon name="student" />
  <AppIcon name="course" :size="20" />
  <AppIcon name="search" color="#1677ff" />
  <!-- mono 强制单色，忽略图标原始配色 -->
  <AppIcon name="payment" :size="18" color="#fff" mono />
  <!-- title 用于无障碍描述 -->
  <AppIcon name="notification" title="消息通知" />
</template>
```

### Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `name` | `IconName` | 必填 | 图标名称，见下方清单 |
| `size` | `string \| number` | `'1em'` | 尺寸；数字按 px 处理，字符串支持任意 CSS 长度 |
| `color` | `string` | `'currentColor'` | 单色图标颜色（路径自带 fill 的图标不受影响） |
| `mono` | `boolean` | `false` | 强制所有路径使用 `color`，适合侧边栏等需要统一颜色的场景 |
| `title` | `string` | `''` | 无障碍标题；传入后 svg 带 `role="img"` |

## 图标清单

| name | 含义 | iconfont ID | 源名称 |
| --- | --- | --- | --- |
| `home` | 首页 | 629343 | 首页 |
| `course` | 课程 | 6500633 | 课程 |
| `lead` | 线索 | 7831481 | 线索 |
| `student` | 学员 | 12842799 | w_学员 |
| `evaluation` | 评价 | 2811149 | 评价 |
| `dict` | 字典 | 8289050 | 字典 |
| `institution` | 机构/学校 | 7765186 | 学校_学校信息 |
| `class` | 班级 | 7385204 | 班级 |
| `attendance` | 考勤 | 1727476 | 235考勤、出勤 |
| `payment` | 缴费 | 16985789 | 缴费 |
| `grade` | 成绩 | 12548117 | 成绩 |
| `exam` | 考试 | 7580595 | 考试 |
| `teacher` | 教师 | 8156489 | 教师 |
| `notification` | 通知 | 577374 | 通知 |
| `settings` | 设置 | 1167181 | 设置 |
| `stats` | 统计 | 18164076 | 统计分析,统计报表,研判 |
| `add` | 新增 | 7450695 | 新增 |
| `edit` | 编辑 | 1183146 | 编辑 |
| `delete` | 删除 | 11372693 | 删除 |
| `search` | 搜索 | 44643751 | 搜索 |
| `logout` | 退出 | 2076271 | 退出 |
| `download` | 下载 | 1167195 | 下载 |
| `export` | 导出 | 5387760 | 导出_o |
| `user` | 用户 | 145442 | 用户 |

## 新增/替换图标

1. 到 iconfont.cn 搜索想要的图标，记录其 ID 与 `show_svg`（页面查看源码即可得到 SVG）。
2. 在 `frontend/src/assets/iconfont/index.ts` 中按相同结构追加一个条目：

```ts
yourName: {
  key: 'yourName',
  label: '中文名',
  sourceId: 123456,
  sourceName: '源名称',
  viewBox: '0 0 1024 1024',
  paths: [{ d: 'M...', fill: '#1677ff' }],
},
```

3. `IconName` 类型会自动扩展，模板中直接使用 `<AppIcon name="yourName" />`。

## 注意事项

- 图标数据来自 iconfont.cn 公开搜索接口，仅供项目内部使用；正式商用前请到各图标详情页确认作者授权说明。
- 多色图标（如 `payment`、`dict`）默认保留原始配色；需要统一颜色时使用 `mono` 属性。
