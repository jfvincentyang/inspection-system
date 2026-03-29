# 物业巡查系统设计文档

## 项目概述

基于企业微信的物业巡查系统，支持任务下发、逐项检查、拍照上传、自动生成报告。

## 需求确认

| 维度 | 内容 |
|------|------|
| 项目类型 | 全新项目 |
| 任务下发 | 企微现有能力 |
| 巡查流程 | 逐项检查 → 拍照 → 提交 |
| 报告推送 | 推送给管理员 |
| 技术栈 | Node.js + Vue3 + SQLite |
| 部署方案 | MVP 个人服务器 → 生产环境上云 |
| 图片存储 | MVP 本地磁盘 → 生产腾讯云 COS |
| 报告格式 | 网页链接 + PDF 导出 |

## 系统架构

```
企业微信
├── 管理员端(PC) - 任务管理、报告查看
└── 巡查员端(H5) - 执行巡查、拍照上传
        │
        ▼
后端服务 (Node.js + Express)
├── API接口
├── 企微消息推送
└── 报告生成
        │
        ▼
数据存储
├── SQLite 数据库
└── 本地文件存储
```

## 数据库设计

### users (用户表)
- id: 主键
- userid: 企微用户ID
- name: 姓名
- role: 角色(admin/inspector)
- created_at: 创建时间

### task_templates (任务模板表)
- id: 主键
- name: 模板名称
- description: 描述
- check_items: 检查项(JSON)
- created_at: 创建时间

### tasks (任务表)
- id: 主键
- template_id: 模板ID
- title: 任务标题
- assignee_id: 执行人ID
- status: 状态(pending/doing/completed)
- due_date: 截止时间
- created_at: 创建时间

### inspection_records (巡查记录表)
- id: 主键
- task_id: 任务ID
- inspector_id: 巡查员ID
- results: 检查结果(JSON)
- photos: 照片路径(JSON)
- notes: 备注
- submitted_at: 提交时间

### reports (报告表)
- id: 主键
- task_id: 任务ID
- record_id: 记录ID
- content: 报告内容(JSON)
- pdf_path: PDF路径
- created_at: 生成时间

## 功能模块

### 管理员端
1. 任务模板管理 - CRUD
2. 任务下发 - 选择模板、执行人、时间
3. 任务列表 - 状态筛选
4. 报告查看 - 网页/PDF
5. 数据统计 - 完成率

### 巡查员端
1. 任务列表 - 待完成/已完成
2. 执行巡查 - 逐项检查、拍照
3. 提交完成
4. 历史记录

## MVP 开发计划

### 阶段1: 基础框架
- 项目初始化
- 数据库设计
- 用户认证

### 阶段2: 管理员功能
- 模板管理
- 任务下发
- 任务列表

### 阶段3: 巡查员功能
- H5页面
- 执行巡查
- 拍照上传

### 阶段4: 报告生成
- 自动生成
- 网页查看
- PDF导出

### 阶段5: 消息推送
- 企微推送
- 任务提醒