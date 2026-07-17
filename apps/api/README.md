# apps/api

后端 API 服务目录。

## 当前已实现

1. `GET /health`
2. `GET /api/meta/mobile-strategy`
3. `GET /api/meta/menus?role=...`
4. `GET /api/projects`
5. `GET /api/templates`
6. `GET /api/tasks`
7. `GET /api/issues`
8. `GET /api/dashboard/summary`
9. `POST /api/mobile/login`
10. `POST /api/admin/projects`
11. `PUT /api/admin/projects/:id`
12. `POST /api/admin/projects/:id/publish`
13. `DELETE /api/admin/projects/:id`
14. `POST /api/admin/templates`
15. `PUT /api/admin/templates/:id`
16. `POST /api/admin/templates/:id/publish`
17. `DELETE /api/admin/templates/:id`
18. `POST /api/admin/plans`
19. `PUT /api/admin/plans/:id`
20. `POST /api/admin/plans/:id/publish`
21. `DELETE /api/admin/plans/:id`
22. `GET /api/mobile/tasks`
23. `GET /api/mobile/issues`
24. `POST /api/mobile/inspections/submit`
25. `POST /api/mobile/issues/:id/rectify`
26. `POST /api/mobile/issues/:id/review`

## 运行

启动前通过运行环境设置需要启用的账号密码。变量名参见项目根目录 README；仓库不提供默认密码。

```bash
npm run dev:api
```

## 当前定位

这一版是“无数据库的原型 API”，主要目的是先把：

- 共享状态机
- 角色菜单
- 移动端无关接口形态
- 巡查 -> 整改 -> 复查闭环

跑通，后续再替换为真正的数据库和业务服务实现。
