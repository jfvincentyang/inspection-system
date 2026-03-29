<template>
  <div class="templates-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>任务模板</span>
          <div class="header-buttons">
            <el-upload
              :show-file-list="false"
              accept=".xlsx,.xls"
              :before-upload="handleImportTemplate"
              style="display: inline-block;"
            >
              <el-button type="success">导入Excel模板</el-button>
            </el-upload>
            <el-button type="primary" @click="showCreateDialog">新建模板</el-button>
          </div>
        </div>
      </template>

      <el-table :data="templates" style="width: 100%">
        <el-table-column prop="name" label="模板名称" />
        <el-table-column prop="description" label="描述" />
        <el-table-column label="检查项" width="300">
          <template #default="{ row }">
            <el-tag v-for="(item, i) in parseItems(row.check_items)" :key="i" style="margin: 2px">
              {{ item }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150">
          <template #default="{ row }">
            <el-button size="small" @click="editTemplate(row)">编辑</el-button>
            <el-button size="small" type="danger" @click="deleteTemplate(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新建/编辑模板对话框 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑模板' : '新建模板'" width="600px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="模板名称">
          <el-input v-model="form.name" placeholder="如：消防设施检查" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" rows="2" />
        </el-form-item>
        <el-form-item label="检查项">
          <div class="check-items">
            <div v-for="(item, i) in form.check_items" :key="i" class="check-item">
              <el-input v-model="form.check_items[i]" placeholder="检查项名称" style="width: 400px" />
              <el-button type="danger" size="small" @click="removeItem(i)">删除</el-button>
            </div>
            <el-button type="primary" size="small" @click="addItem">+ 添加检查项</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveTemplate">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { templateApi } from '../api'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3006/api'

const templates = ref([])
const dialogVisible = ref(false)
const editingId = ref(null)
const form = ref({
  name: '',
  description: '',
  check_items: ['']
})

function parseItems(json) {
  try {
    return JSON.parse(json) || []
  } catch {
    return []
  }
}

async function loadTemplates() {
  const res = await templateApi.getList()
  templates.value = res.data.data
}

function showCreateDialog() {
  editingId.value = null
  form.value = { name: '', description: '', check_items: [''] }
  dialogVisible.value = true
}

function editTemplate(row) {
  editingId.value = row.id
  form.value = {
    name: row.name,
    description: row.description,
    check_items: parseItems(row.check_items)
  }
  dialogVisible.value = true
}

function addItem() {
  form.value.check_items.push('')
}

function removeItem(i) {
  form.value.check_items.splice(i, 1)
}

async function saveTemplate() {
  if (!form.value.name || form.value.check_items.filter(i => i).length === 0) {
    ElMessage.warning('请填写模板名称和至少一个检查项')
    return
  }

  const items = form.value.check_items.filter(i => i)

  if (editingId.value) {
    await templateApi.update(editingId.value, { ...form.value, check_items: items })
  } else {
    await templateApi.create({ ...form.value, check_items: items })
  }

  ElMessage.success('保存成功')
  dialogVisible.value = false
  loadTemplates()
}

async function deleteTemplate(row) {
  await ElMessageBox.confirm('确定删除该模板？', '提示', { type: 'warning' })
  await templateApi.delete(row.id)
  ElMessage.success('删除成功')
  loadTemplates()
}

// 导入Excel生成模板
async function handleImportTemplate(file) {
  const formData = new FormData()
  formData.append('file', file)

  try {
    ElMessage.info('正在导入...')
    const res = await fetch(`${API_BASE}/templates/import`, {
      method: 'POST',
      body: formData
    })
    const result = await res.json()

    if (result.success) {
      const { imported, templates } = result.data
      let msg = `成功导入 ${imported} 个模板：\n`
      templates.forEach(t => {
        msg += `${t.name}(${t.items}项)\n`
      })
      ElMessage.success(`导入成功：${imported}个模板`)
      loadTemplates()
    } else {
      ElMessage.error(result.message || '导入失败')
    }
  } catch (e) {
    ElMessage.error('导入失败: ' + e.message)
  }

  return false
}

onMounted(() => {
  loadTemplates()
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
  gap: 8px;
}
.check-items {
  width: 100%;
}
.check-item {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
</style>