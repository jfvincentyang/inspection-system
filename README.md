# 物业巡查管理系统

这个目录是一个全新的独立项目骨架，用于承接“物业巡查管理系统”的后续开发，不再和当前知识库 MVP 混在同一个仓库里。

## 当前阶段决策

- 一期移动端优先采用安卓 App
- 二期在合法域名和 HTTPS 条件成熟后，再评估补充微信小程序
- 后端 API 保持移动端无关，避免未来从 App 切换到小程序时重做业务逻辑

## 目录结构

```text
inspection/
  apps/
    api/           # 后端 API 服务
    admin-web/     # 管理后台
    mobile-app/    # 巡查端移动应用（一期安卓优先）
  packages/
    contracts/     # 共享接口定义、状态枚举、数据模型
  docs/
    architecture.md
    roadmap.md
```

## 一期目标

1. 巡查模板管理
2. 巡查计划与任务生成
3. 现场巡查与问题上报
4. 整改提报与复查关闭
5. 统计报表与超期预警

## 当前可运行内容

目前已经提供一版可运行的 API 原型，覆盖：

1. 移动端策略蓝图接口
2. 登录与按角色返回菜单
3. 项目、模板、任务、问题列表
4. 后台新增项目、模板、任务计划
5. 巡查提交后自动生成问题单
6. 整改提交
7. 复查通过/驳回

## 本地运行

```bash
npm test
npm run dev:api
npm run dev:admin
npm run dev:mobile
```

启动后可访问：

- `GET /health`
- `GET /api/meta/mobile-strategy`
- `POST /api/mobile/login`
- `GET /api/mobile/tasks`
- `POST /api/mobile/inspections/submit`
- `POST /api/mobile/issues/:id/rectify`
- `POST /api/mobile/issues/:id/review`

后台原型地址：

- `http://127.0.0.1:4300`

移动端原型地址：

- `http://127.0.0.1:4400`

## 当前后台页面

1. 首页看板
2. 项目管理
3. 模板管理
4. 任务计划

## 当前移动端页面

1. 登录
2. 首页待办
3. 我的任务
4. 问题台账
5. 巡查提交
6. 整改提交
7. 复查处理

默认端口：`4100`

## 本地账号配置

仓库只提供演示用户名，不保存或预填密码。启动 API 前，请在本机环境变量中为需要使用的角色设置密码：

| 角色 | 用户名 | 环境变量 |
|------|------|------|
| 系统管理员 | `admin` | `INSPECTION_ADMIN_PASSWORD` |
| 品质经理 | `quality.manager` | `INSPECTION_QUALITY_MANAGER_PASSWORD` |
| 巡查员 | `inspector.chen` | `INSPECTION_INSPECTOR_PASSWORD` |
| 项目经理 | `project.li` | `INSPECTION_PROJECT_MANAGER_PASSWORD` |
| 整改责任人 | `rectify.wang` | `INSPECTION_RECTIFICATION_OWNER_PASSWORD` |

不要把实际密码写进代码、README 或提交到 Git。未配置密码的账号会返回 `503`，不会使用默认密码。

## 技术建议

- `apps/api`: NestJS 或 Spring Boot
- `apps/admin-web`: Vue 3 + Element Plus
- `apps/mobile-app`: uni-app 或 Flutter
- `packages/contracts`: TypeScript 类型、接口契约、状态机
- 数据层: PostgreSQL + Redis + MinIO

## 下一步

1. 在 `apps/api` 初始化服务端工程
2. 在 `packages/contracts` 固化任务、问题、整改、复查的数据模型
3. 在 `apps/admin-web` 和 `apps/mobile-app` 按共享契约联调
