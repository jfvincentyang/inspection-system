# 物业巡查系统

基于企业微信的物业巡查管理系统 MVP 版本。

## 功能特性

- ✅ 任务模板管理（支持 Excel 导入）
- ✅ 任务多模板选择
- ✅ 移动端巡查（逐项检查、拍照上传）
- ✅ 报告生成与 PDF 导出
- ✅ 数据统计

## 技术栈

- **前端**: Vue3 + Element Plus + Vite
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **部署**: Nginx + systemd

## 快速开始

### 后端

```bash
cd backend
npm install
cp .env.example .env
# 编辑 .env 配置
npm start
```

### 前端

```bash
cd frontend
npm install
npm run build
# 部署到 Nginx
```

## 配置说明

### 环境变量

```env
# 企业微信配置（可选）
WECOM_CORP_ID=your_corp_id
WECOM_AGENT_ID=your_agent_id
WECOM_SECRET=your_secret

# 服务器配置
PORT=3006
BASE_URL=http://your-domain.com
```

## 部署

```bash
# 构建前端
cd frontend && npm run build

# 部署到 Nginx
cp -r dist/* /usr/share/nginx/html/inspection/

# 启动后端服务
systemctl start inspection-backend
```

## License

MIT