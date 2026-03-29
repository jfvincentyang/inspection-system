<template>
  <div class="tasks-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>任务管理</span>
          <div class="header-buttons">
            <el-button @click="downloadTemplate">下载导入模板</el-button>
            <el-upload
              :show-file-list="false"
              accept=".xlsx,.xls"
              :before-upload="handleImport"
              style="display: inline-block; margin-left: 8px;"
            >
              <el-button type="success">Excel导入</el-button>
            </el-upload>
            <el-button type="primary" @click="showCreateDialog">新建任务</el-button>
          </div>
        </div>
      </template>

      <!-- 筛选 -->
      <div class="filter-bar">
        <el-select v-model="filter.status" placeholder="状态筛选" clearable @change="loadTasks">
          <el-option label="待执行" value="pending" />
          <el-option label="进行中" value="doing" />
          <el-option label="已完成" value="completed" />
        </el-select>
      </div>

      <!-- 任务列表 -->
      <el-table :data="tasks" style="width: 100%">
        <el-table-column prop="title" label="任务名称" />
        <el-table-column prop="template_name" label="模板" width="150" />
        <el-table-column prop="assignee_name" label="执行人" width="120" />
        <el-table-column prop="due_date" label="截止时间" width="180">
          <template #default="{ row }">
            {{ row.due_date ? new Date(row.due_date).toLocaleString() : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusMap[row.status]?.type">
              {{ statusMap[row.status]?.label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button size="small" @click="viewReport(row)" :disabled="row.status !== 'completed'">
              查看报告
            </el-button>
            <el-button size="small" type="danger" @click="deleteTask(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新建任务对话框 -->
    <el-dialog v-model="createDialogVisible" title="新建任务" width="500px">
      <el-form :model="taskForm" label-width="80px">
        <el-form-item label="任务名称">
          <el-input v-model="taskForm.title" placeholder="请输入任务名称" />
        </el-form-item>
        <el-form-item label="任务模板">
          <el-select v-model="taskForm.template_ids" multiple placeholder="可多选模板" style="width: 100%">
            <el-option
              v-for="t in templates"
              :key="t.id"
              :label="t.name"
              :value="t.id"
            />
          </el-select>
          <div v-if="taskForm.template_ids.length > 0" class="selected-info">
            <el-tag v-for="id in taskForm.template_ids" :key="id" style="margin: 4px">
              {{ getTemplateName(id) }} ({{ getTemplateItemCount(id) }}项)
            </el-tag>
            <p class="total-items">共 {{ getTotalItems }} 个检查项</p>
          </div>
        </el-form-item>
        <el-form-item label="执行人">
          <el-select v-model="taskForm.assignee_id" placeholder="选择执行人" style="width: 100%">
            <el-option
              v-for="u in users"
              :key="u.id"
              :label="u.name"
              :value="u.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="截止时间">
          <el-date-picker
            v-model="taskForm.due_date"
            type="datetime"
            placeholder="选择截止时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="taskForm.description" type="textarea" rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="createTask">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { taskApi, templateApi, userApi, wecomApi } from '../api'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3006/api'

const router = useRouter()
const tasks = ref([])
const templates = ref([])
const users = ref([])
const filter = ref({ status: '' })
const createDialogVisible = ref(false)
const taskForm = ref({
  title: '',
  template_ids: [],
  assignee_id: null,
  due_date: null,
  description: ''
})

const statusMap = {
  pending: { label: '待执行', type: 'info' },
  doing: { label: '进行中', type: 'warning' },
  completed: { label: '已完成', type: 'success' }
}

async function loadTasks() {
  const params = {}
  if (filter.value.status) params.status = filter.value.status
  const res = await taskApi.getList(params)
  tasks.value = res.data.data
}

async function loadTemplates() {
  const res = await templateApi.getList()
  templates.value = res.data.data
}

async function loadUsers() {
  const res = await userApi.getList()
  users.value = res.data.data
}

function showCreateDialog() {
  taskForm.value = {
    title: '',
    template_ids: [],
    assignee_id: null,
    due_date: null,
    description: ''
  }
  createDialogVisible.value = true
}

// 获取模板名称
function getTemplateName(id) {
  const t = templates.value.find(t => t.id === id)
  return t ? t.name : ''
}

// 获取模板检查项数量
function getTemplateItemCount(id) {
  const t = templates.value.find(t => t.id === id)
  if (!t) return 0
  try {
    return JSON.parse(t.check_items || '[]').length
  } catch {
    return 0
  }
}

// 计算总检查项数
const getTotalItems = computed(() => {
  let total = 0
  for (const id of taskForm.value.template_ids) {
    total += getTemplateItemCount(id)
  }
  return total
})

async function createTask() {
  if (taskForm.value.template_ids.length === 0) {
    ElMessage.warning('请选择至少一个模板')
    return
  }
  if (!taskForm.value.assignee_id) {
    ElMessage.warning('请选择执行人')
    return
  }

  const res = await taskApi.create({
    title: taskForm.value.title,
    template_ids: taskForm.value.template_ids,
    assignee_id: taskForm.value.assignee_id,
    due_date: taskForm.value.due_date?.toISOString(),
    description: taskForm.value.description
  })

  // 发送企微通知
  try {
    const user = users.value.find(u => u.id === taskForm.value.assignee_id)
    if (user && user.userid) {
      await wecomApi.sendTaskNotice({
        userid: user.userid,
        task_id: res.data.data.id,
        task_title: res.data.data.title
      })
    }
  } catch (e) {
    console.error('发送通知失败', e)
  }

  ElMessage.success('创建成功')
  createDialogVisible.value = false
  loadTasks()
}

function viewReport(row) {
  router.push(`/report/${row.id}`)
}

async function deleteTask(row) {
  // 简单删除，实际应该有确认和后端删除接口
  ElMessage.success('删除成功（演示）')
  loadTasks()
}

// 下载导入模板
function downloadTemplate() {
  window.open(`${API_BASE}/tasks/template`, '_blank')
}

// Excel 导入
async function handleImport(file) {
  const formData = new FormData()
  formData.append('file', file)

  try {
    ElMessage.info('正在导入...')
    const res = await fetch(`${API_BASE}/tasks/import`, {
      method: 'POST',
      body: formData
    })
    const result = await res.json()

    if (result.success) {
      const { total, success, failed, errors } = result.data
      let msg = `导入完成：共${total}条，成功${success}条`
      if (failed > 0) {
        msg += `，失败${failed}条`
      }
      ElMessage.success(msg)

      if (errors && errors.length > 0) {
        console.warn('导入错误:', errors)
      }

      loadTasks()
    } else {
      ElMessage.error(result.message || '导入失败')
    }
  } catch (e) {
    ElMessage.error('导入失败: ' + e.message)
  }

  return false // 阻止默认上传行为
}

onMounted(() => {
  loadTasks()
  loadTemplates()
  loadUsers()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.header-buttons {
  display: flex;
  align-items: center;
}
.filter-bar {
  margin-bottom: 16px;
}
.selected-info {
  margin-top: 8px;
  padding: 8px;
  background: #f5f7fa;
  border-radius: 4px;
}
.total-items {
  margin: 8px 0 0;
  color: #409eff;
  font-weight: 500;
}
</style>