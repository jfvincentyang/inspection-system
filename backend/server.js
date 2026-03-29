const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
require('dotenv').config();

const { db, initDB } = require('./db');
const wecom = require('./wecom');

// 初始化数据库
initDB();

const app = express();
const PORT = process.env.PORT || 3006;

// 中间件
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/photos');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// ==================== 用户相关 ====================

// 获取/创建用户（企微登录）
app.post('/api/users/login', (req, res) => {
  const { userid, name, avatar } = req.body;

  let user = db.prepare('SELECT * FROM users WHERE userid = ?').get(userid);

  if (!user) {
    const result = db.prepare(
      'INSERT INTO users (userid, name, avatar, role) VALUES (?, ?, ?, ?)'
    ).run(userid, name, avatar || '', 'inspector');
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  }

  res.json({ success: true, data: user });
});

// 获取用户列表
app.get('/api/users', (req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  res.json({ success: true, data: users });
});

// ==================== 任务模板 ====================

// 获取模板列表
app.get('/api/templates', (req, res) => {
  const templates = db.prepare('SELECT * FROM task_templates ORDER BY created_at DESC').all();
  res.json({ success: true, data: templates });
});

// 创建模板
app.post('/api/templates', (req, res) => {
  const { name, description, check_items, created_by } = req.body;

  const result = db.prepare(
    'INSERT INTO task_templates (name, description, check_items, created_by) VALUES (?, ?, ?, ?)'
  ).run(name, description || '', JSON.stringify(check_items), created_by || 1);

  const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, data: template });
});

// 更新模板
app.put('/api/templates/:id', (req, res) => {
  const { id } = req.params;
  const { name, description, check_items } = req.body;

  db.prepare(
    'UPDATE task_templates SET name = ?, description = ?, check_items = ? WHERE id = ?'
  ).run(name, description || '', JSON.stringify(check_items), id);

  const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(id);
  res.json({ success: true, data: template });
});

// 删除模板
app.delete('/api/templates/:id', (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM task_templates WHERE id = ?').run(id);
  res.json({ success: true });
});

// ==================== 任务管理 ====================

// 获取任务列表
app.get('/api/tasks', (req, res) => {
  const { status, assignee_id } = req.query;
  let sql = `
    SELECT t.*, u.name as assignee_name
    FROM tasks t
    LEFT JOIN users u ON t.assignee_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    sql += ' AND t.status = ?';
    params.push(status);
  }
  if (assignee_id) {
    sql += ' AND t.assignee_id = ?';
    params.push(assignee_id);
  }

  sql += ' ORDER BY t.created_at DESC';

  const tasks = db.prepare(sql).all(...params);

  // 为每个任务获取检查项
  tasks.forEach(task => {
    // 获取任务关联的模板名称
    const template = db.prepare('SELECT name, check_items FROM task_templates WHERE id = ?').get(task.template_id);
    if (template) {
      task.template_name = template.name;
      task.check_items = JSON.parse(template.check_items || '[]');
    } else {
      task.template_name = '';
      task.check_items = [];
    }
  });

  res.json({ success: true, data: tasks });
});

// 创建任务（支持多模板）
app.post('/api/tasks', (req, res) => {
  const { template_ids, title, description, assignee_id, due_date, created_by } = req.body;

  // 支持单模板和多模板
  const templateIdList = Array.isArray(template_ids) ? template_ids : [req.body.template_id].filter(Boolean);

  if (templateIdList.length === 0) {
    return res.status(400).json({ success: false, message: '请选择至少一个模板' });
  }

  // 合并所有模板的检查项
  let allCheckItems = [];
  let templateNames = [];

  for (const templateId of templateIdList) {
    const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(templateId);
    if (template) {
      templateNames.push(template.name);
      const items = JSON.parse(template.check_items || '[]');
      allCheckItems = allCheckItems.concat(items);
    }
  }

  // 创建任务（使用第一个模板ID，检查项合并存储）
  const result = db.prepare(
    'INSERT INTO tasks (template_id, title, description, assignee_id, due_date, created_by, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    templateIdList[0],
    title || templateNames.join(' + '),
    description || '',
    assignee_id,
    due_date || null,
    created_by || 1,
    'pending'
  );

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);

  // 附加合并后的检查项和模板名称
  task.check_items = allCheckItems;
  task.template_names = templateNames;

  res.json({ success: true, data: task });
});

// ==================== Excel 批量导入任务 ====================

// 下载导入模板（必须放在 :id 路由之前）
app.get('/api/tasks/template', (req, res) => {
  const templateData = [
    ['任务名称', '模板ID', '执行人ID', '截止日期', '描述'],
    ['消防设施巡查', '1', '1', '2026-03-28', 'A栋消防检查'],
    ['电梯安全检查', '2', '1', '2026-03-29', 'B栋电梯检查'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(templateData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '任务导入模板');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename=task_template.xlsx');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// Excel 批量导入任务（必须放在 :id 路由之前）
const excelUpload = multer({ dest: '/tmp/' });

app.post('/api/tasks/import', excelUpload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: '请上传文件' });
  }

  try {
    // 读取Excel文件
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);

    if (data.length === 0) {
      return res.status(400).json({ success: false, message: 'Excel文件为空' });
    }

    const results = { success: 0, failed: 0, errors: [] };

    // 批量插入任务
    const insertStmt = db.prepare(`
      INSERT INTO tasks (title, template_id, assignee_id, due_date, description, status, created_by)
      VALUES (?, ?, ?, ?, ?, 'pending', 1)
    `);

    const insertMany = db.transaction((tasks) => {
      for (const row of tasks) {
        try {
          // 字段映射（支持中英文表头）
          const title = row['任务名称'] || row['title'] || row['任务'];
          const templateId = row['模板ID'] || row['template_id'] || row['模板'] || 1;
          const assigneeId = row['执行人ID'] || row['assignee_id'] || row['执行人'] || 1;
          const dueDate = row['截止日期'] || row['due_date'] || row['截止时间'] || null;
          const description = row['描述'] || row['description'] || row['备注'] || '';

          if (!title) {
            results.failed++;
            results.errors.push(`第${results.success + results.failed}行: 缺少任务名称`);
            continue;
          }

          // 处理日期格式
          let formattedDate = null;
          if (dueDate) {
            if (typeof dueDate === 'number') {
              // Excel 日期序列号转换
              const date = new Date((dueDate - 25569) * 86400 * 1000);
              formattedDate = date.toISOString();
            } else {
              formattedDate = new Date(dueDate).toISOString();
            }
          }

          insertStmt.run(title, templateId, assigneeId, formattedDate, description);
          results.success++;
        } catch (e) {
          results.failed++;
          results.errors.push(`第${results.success + results.failed}行: ${e.message}`);
        }
      }
    });

    insertMany(data);

    // 删除临时文件
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      data: {
        total: data.length,
        success: results.success,
        failed: results.failed,
        errors: results.errors.slice(0, 10) // 只返回前10条错误
      }
    });
  } catch (error) {
    // 删除临时文件
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: '导入失败: ' + error.message });
  }
});

// 导入Excel生成任务模板
app.post('/api/templates/import', excelUpload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: '请上传文件' });
  }

  try {
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    // 解析检查项（按区域分组）
    const templates = [];
    let currentArea = '';
    let currentItems = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;

      const area = row[0]; // 第一列是检查区域
      const item = row[1]; // 第二列是检查要求

      // 如果有新区域且之前有数据，保存之前的
      if (area && area.trim() && area !== '检查区域' && !area.includes('检查日期') && !area.includes('检查人') && !area.includes('检查表') && !area.includes('整改意见')) {
        if (currentArea && currentItems.length > 0) {
          templates.push({
            name: currentArea,
            check_items: [...currentItems]
          });
        }
        currentArea = area.trim();
        currentItems = [];
      }

      // 添加检查项
      if (item && item.trim()) {
        // 提取检查项文本（去掉序号）
        const itemText = item.trim();
        currentItems.push(itemText);
      }
    }

    // 保存最后一个区域
    if (currentArea && currentItems.length > 0) {
      templates.push({
        name: currentArea,
        check_items: [...currentItems]
      });
    }

    // 批量插入模板
    const insertStmt = db.prepare(
      'INSERT INTO task_templates (name, description, check_items, created_by) VALUES (?, ?, ?, 1)'
    );

    const insertMany = db.transaction((tpls) => {
      for (const tpl of tpls) {
        insertStmt.run(tpl.name, `从Excel导入`, JSON.stringify(tpl.check_items));
      }
    });

    insertMany(templates);

    // 删除临时文件
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      data: {
        imported: templates.length,
        templates: templates.map(t => ({ name: t.name, items: t.check_items.length }))
      }
    });
  } catch (error) {
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: '导入失败: ' + error.message });
  }
});

// 更新任务状态
app.put('/api/tasks/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, id);

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json({ success: true, data: task });
});

// 获取任务详情
app.get('/api/tasks/:id', (req, res) => {
  const { id } = req.params;

  const task = db.prepare(`
    SELECT t.*, u.name as assignee_name, tt.name as template_name, tt.check_items
    FROM tasks t
    LEFT JOIN users u ON t.assignee_id = u.id
    LEFT JOIN task_templates tt ON t.template_id = tt.id
    WHERE t.id = ?
  `).get(id);

  if (task) {
    task.check_items = JSON.parse(task.check_items || '[]');
  }

  res.json({ success: true, data: task });
});

// ==================== 巡查记录 ====================

// 提交巡查记录
app.post('/api/records', upload.array('photos', 50), (req, res) => {
  const { task_id, inspector_id, results, notes, location, photo_indexes } = req.body;

  // 解析检查结果
  const resultsArray = JSON.parse(results || '[]');
  const photoIndexesArray = photo_indexes ? JSON.parse(photo_indexes) : [];

  // 处理上传的照片，按检查项索引分组
  const photoUrls = req.files ? req.files.map(f => `/uploads/photos/${f.filename}`) : [];

  // 将照片URL关联到对应的检查项
  photoUrls.forEach((url, i) => {
    const checkItemIndex = photoIndexesArray[i];
    if (checkItemIndex !== undefined && resultsArray[checkItemIndex]) {
      if (!resultsArray[checkItemIndex].photos) {
        resultsArray[checkItemIndex].photos = [];
      }
      resultsArray[checkItemIndex].photos.push(url);
    }
  });

  // 确保每个结果都有photos数组
  resultsArray.forEach(r => {
    if (!r.photos) r.photos = [];
  });

  const result = db.prepare(
    'INSERT INTO inspection_records (task_id, inspector_id, results, photos, notes, location) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    task_id,
    inspector_id,
    JSON.stringify(resultsArray),
    JSON.stringify(photoUrls),
    notes || '',
    location || ''
  );

  // 更新任务状态为已完成
  db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run('completed', task_id);

  const record = db.prepare('SELECT * FROM inspection_records WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, data: record });
});

// 获取巡查记录
app.get('/api/records/:taskId', (req, res) => {
  const { taskId } = req.params;

  const record = db.prepare(`
    SELECT ir.*, u.name as inspector_name
    FROM inspection_records ir
    LEFT JOIN users u ON ir.inspector_id = u.id
    WHERE ir.task_id = ?
  `).get(taskId);

  if (record) {
    record.photos = JSON.parse(record.photos || '[]');
  }

  res.json({ success: true, data: record });
});

// ==================== 报告 ====================

// 获取报告
app.get('/api/reports/:taskId', (req, res) => {
  const { taskId } = req.params;

  const report = db.prepare(`
    SELECT r.*, t.title as task_title, u.name as inspector_name
    FROM reports r
    LEFT JOIN tasks t ON r.task_id = t.id
    LEFT JOIN inspection_records ir ON r.record_id = ir.id
    LEFT JOIN users u ON ir.inspector_id = u.id
    WHERE r.task_id = ?
  `).get(taskId);

  res.json({ success: true, data: report });
});

// 生成报告
app.post('/api/reports/generate/:taskId', (req, res) => {
  const { taskId } = req.params;

  // 获取任务和记录信息
  const task = db.prepare(`
    SELECT t.*, tt.name as template_name
    FROM tasks t
    LEFT JOIN task_templates tt ON t.template_id = tt.id
    WHERE t.id = ?
  `).get(taskId);

  const record = db.prepare(`
    SELECT ir.*, u.name as inspector_name
    FROM inspection_records ir
    LEFT JOIN users u ON ir.inspector_id = u.id
    WHERE ir.task_id = ?
  `).get(taskId);

  if (!task || !record) {
    return res.status(404).json({ success: false, message: '任务或记录不存在' });
  }

  // 生成报告内容
  const reportContent = {
    taskTitle: task.title,
    templateName: task.template_name,
    inspector: record.inspector_name,
    submittedAt: record.submitted_at,
    results: JSON.parse(record.results || '{}'),
    photos: JSON.parse(record.photos || '[]'),
    notes: record.notes,
    location: record.location
  };

  // 检查是否已有报告
  let report = db.prepare('SELECT * FROM reports WHERE task_id = ?').get(taskId);

  if (report) {
    db.prepare('UPDATE reports SET content = ? WHERE id = ?').run(JSON.stringify(reportContent), report.id);
  } else {
    const result = db.prepare(
      'INSERT INTO reports (task_id, record_id, content) VALUES (?, ?, ?)'
    ).run(taskId, record.id, JSON.stringify(reportContent));
    report = db.prepare('SELECT * FROM reports WHERE id = ?').get(result.lastInsertRowid);
  }

  res.json({ success: true, data: { ...report, content: reportContent } });
});

// 导出报告为HTML（用于打印/PDF）
app.get('/api/reports/:taskId/html', (req, res) => {
  const { taskId } = req.params;

  const task = db.prepare(`
    SELECT t.*, tt.name as template_name, tt.check_items
    FROM tasks t
    LEFT JOIN task_templates tt ON t.template_id = tt.id
    WHERE t.id = ?
  `).get(taskId);

  const record = db.prepare(`
    SELECT ir.*, u.name as inspector_name
    FROM inspection_records ir
    LEFT JOIN users u ON ir.inspector_id = u.id
    WHERE ir.task_id = ?
  `).get(taskId);

  if (!task) {
    return res.status(404).send('任务不存在');
  }

  const checkItems = JSON.parse(task.check_items || '[]');
  const results = record ? JSON.parse(record.results || '[]') : [];
  const allPhotos = record ? JSON.parse(record.photos || '[]') : [];

  // 基础URL用于照片路径
  const baseUrl = process.env.BASE_URL || 'http://122.51.11.2';

  // 生成检查项HTML（每项旁边显示照片）
  const checkItemsHtml = checkItems.map((item, i) => {
    const result = results[i] || { status: 'normal', note: '', photos: [] };
    const itemPhotos = result.photos || [];
    const photosHtml = itemPhotos.length > 0 
      ? `<div class="item-photos">${itemPhotos.map(p => {
          // 使用 nginx 代理路径
          const photoUrl = p.startsWith('http') ? p : `${baseUrl}/inspection-uploads/${p.replace('/uploads/', '')}`;
          return `<img src="${photoUrl}" alt="检查照片" onerror="this.style.display='none'">`;
        }).join('')}</div>` 
      : '';

    return `
      <tr>
        <td style="width: 40px; text-align: center;">${i + 1}</td>
        <td style="width: 200px;">${item}</td>
        <td style="width: 70px; text-align: center;" class="${result.status === 'abnormal' ? 'status-issue' : 'status-ok'}">
          ${result.status === 'abnormal' ? '✗ 异常' : '✓ 正常'}
        </td>
        <td style="width: 150px;">${result.note || '-'}</td>
        <td>${photosHtml}</td>
      </tr>
    `;
  }).join('');

  const html = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>巡查报告 - ${task.title}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: "Microsoft YaHei", "微软雅黑", sans-serif;
      padding: 40px;
      color: #333;
      line-height: 1.6;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #409eff;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      font-size: 24px;
      color: #303133;
      margin-bottom: 10px;
    }
    .header p {
      color: #909399;
      font-size: 14px;
    }
    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 30px;
    }
    .info-table td {
      border: 1px solid #dcdfe6;
      padding: 12px;
      font-size: 14px;
    }
    .info-table td:first-child {
      width: 120px;
      background: #f5f7fa;
      font-weight: bold;
    }
    .section-title {
      font-size: 16px;
      font-weight: bold;
      color: #303133;
      margin: 25px 0 15px;
      padding-left: 10px;
      border-left: 4px solid #409eff;
    }
    .check-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .check-table th {
      background: #409eff;
      color: white;
      padding: 10px;
      text-align: left;
      font-size: 14px;
    }
    .check-table td {
      border: 1px solid #dcdfe6;
      padding: 10px;
      font-size: 14px;
      vertical-align: top;
    }
    .check-table tr:nth-child(even) {
      background: #fafafa;
    }
    .status-ok { color: #67c23a; font-weight: bold; }
    .status-issue { color: #f56c6c; font-weight: bold; }
    .item-photos {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .item-photos img {
      width: 80px;
      height: 80px;
      object-fit: cover;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #dcdfe6;
      text-align: center;
      color: #909399;
      font-size: 12px;
    }
    @media print {
      body { padding: 20px; }
      .item-photos img { width: 60px; height: 60px; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>📋 巡查报告</h1>
    <p>生成时间：${new Date().toLocaleString('zh-CN')}</p>
  </div>

  <table class="info-table">
    <tr>
      <td>任务名称</td>
      <td>${task.title}</td>
    </tr>
    <tr>
      <td>检查类型</td>
      <td>${task.template_name || '-'}</td>
    </tr>
    <tr>
      <td>巡查人员</td>
      <td>${record?.inspector_name || '-'}</td>
    </tr>
    <tr>
      <td>提交时间</td>
      <td>${record?.submitted_at ? new Date(record.submitted_at).toLocaleString('zh-CN') : '-'}</td>
    </tr>
    <tr>
      <td>任务状态</td>
      <td style="color: ${task.status === 'completed' ? '#67c23a' : '#e6a23c'}; font-weight: bold;">
        ${task.status === 'completed' ? '✓ 已完成' : '○ 进行中'}
      </td>
    </tr>
  </table>

  <div class="section-title">检查结果</div>
  <table class="check-table">
    <thead>
      <tr>
        <th>序号</th>
        <th>检查项目</th>
        <th>状态</th>
        <th>备注</th>
        <th>照片</th>
      </tr>
    </thead>
    <tbody>
      ${checkItemsHtml}
    </tbody>
  </table>

  ${record?.notes ? `
    <div class="section-title">备注说明</div>
    <p style="padding: 10px; background: #f5f7fa; border-radius: 4px;">${record.notes}</p>
  ` : ''}

  <div class="footer">
    <p>本报告由物业巡查系统自动生成</p>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 500);
    }
  </script>
</body>
</html>
  `;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

// ==================== 统计 ====================

app.get('/api/stats', (req, res) => {
  const totalTasks = db.prepare('SELECT COUNT(*) as count FROM tasks').get().count;
  const completedTasks = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE status = ?').get('completed').count;
  const pendingTasks = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE status = ?').get('pending').count;

  res.json({
    success: true,
    data: {
      total: totalTasks,
      completed: completedTasks,
      pending: pendingTasks,
      completionRate: totalTasks > 0 ? Math.round(completedTasks / totalTasks * 100) : 0
    }
  });
});

// ==================== 企业微信登录 ====================

// 获取企微授权URL
app.get('/api/wecom/oauth-url', (req, res) => {
  const { redirect, state } = req.query;
  const baseUrl = process.env.BASE_URL || 'http://122.51.11.2';
  const redirectUri = redirect || `${baseUrl}/inspection/mobile/my-tasks`;
  const url = wecom.getOAuthUrl(redirectUri, state || '');
  res.json({ success: true, data: { url } });
});

// 企微OAuth回调 - 通过code获取用户信息
app.get('/api/wecom/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code) {
    return res.status(400).json({ success: false, message: '缺少授权码' });
  }

  try {
    // 获取用户信息
    const userInfo = await wecom.getUserInfo(code);
    const userid = userInfo.userid;

    if (!userid) {
      return res.status(400).json({ success: false, message: '获取用户ID失败' });
    }

    // 获取用户详细信息
    const userDetail = await wecom.getUserDetail(userid);

    // 创建或更新用户
    let user = db.prepare('SELECT * FROM users WHERE userid = ?').get(userid);

    if (!user) {
      const result = db.prepare(
        'INSERT INTO users (userid, name, avatar, role) VALUES (?, ?, ?, ?)'
      ).run(userid, userDetail.name, userDetail.avatar || '', 'inspector');
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    } else {
      // 更新用户信息
      db.prepare('UPDATE users SET name = ?, avatar = ? WHERE userid = ?')
        .run(userDetail.name, userDetail.avatar || '', userid);
      user = db.prepare('SELECT * FROM users WHERE userid = ?').get(userid);
    }

    // 重定向到前端
    res.redirect(`/inspection/mobile/my-tasks?uid=${user.id}&name=${encodeURIComponent(user.name)}`);
  } catch (error) {
    console.error('企微登录失败:', error);
    res.redirect(`/inspection/mobile/my-tasks?error=${encodeURIComponent(error.message)}`);
  }
});

// 企微登录（前端通过code调用）
app.post('/api/wecom/login', async (req, res) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ success: false, message: '缺少授权码' });
  }

  try {
    const userInfo = await wecom.getUserInfo(code);
    const userid = userInfo.userid;

    if (!userid) {
      return res.status(400).json({ success: false, message: '获取用户ID失败' });
    }

    const userDetail = await wecom.getUserDetail(userid);

    let user = db.prepare('SELECT * FROM users WHERE userid = ?').get(userid);

    if (!user) {
      const result = db.prepare(
        'INSERT INTO users (userid, name, avatar, role) VALUES (?, ?, ?, ?)'
      ).run(userid, userDetail.name, userDetail.avatar || '', 'inspector');
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    } else {
      db.prepare('UPDATE users SET name = ?, avatar = ? WHERE userid = ?')
        .run(userDetail.name, userDetail.avatar || '', userid);
      user = db.prepare('SELECT * FROM users WHERE userid = ?').get(userid);
    }

    res.json({ success: true, data: user });
  } catch (error) {
    console.error('企微登录失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 企业微信消息推送 ====================

// 发送任务通知
app.post('/api/wecom/send-task-notice', async (req, res) => {
  const { userid, task_id, task_title } = req.body;

  if (!userid || !task_id) {
    return res.status(400).json({ success: false, message: '缺少参数' });
  }

  try {
    const baseUrl = process.env.BASE_URL || 'http://122.51.11.2';
    const taskUrl = `${baseUrl}/inspection/mobile/inspect/${task_id}`;

    const result = await wecom.sendTextMessage(
      userid,
      `【新巡查任务】\n任务：${task_title}\n请点击链接查看详情：\n${taskUrl}`
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('发送消息失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 发送任务完成通知给管理员
app.post('/api/wecom/send-complete-notice', async (req, res) => {
  const { admin_userid, task_title, inspector_name } = req.body;

  try {
    await wecom.sendTextMessage(
      admin_userid,
      `【巡查完成通知】\n任务：${task_title}\n巡查员：${inspector_name}\n已提交巡查报告，请查看。`
    );
    res.json({ success: true });
  } catch (error) {
    console.error('发送消息失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 巡查系统后端服务已启动: http://localhost:${PORT}`);
});