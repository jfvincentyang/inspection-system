<template>
  <div class="report-page">
    <el-card v-if="report">
      <template #header>
        <div class="report-header">
          <h2>{{ report.content?.taskTitle || '巡查报告' }}</h2>
          <div class="header-actions">
            <el-button type="primary" @click="exportPdf">
              <el-icon><Download /></el-icon>
              导出PDF
            </el-button>
            <el-button @click="goBack">返回</el-button>
          </div>
        </div>
      </template>

      <el-descriptions :column="2" border>
        <el-descriptions-item label="模板">{{ report.content?.templateName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="巡查员">{{ report.content?.inspector || '-' }}</el-descriptions-item>
        <el-descriptions-item label="提交时间">{{ formatTime(report.content?.submittedAt) }}</el-descriptions-item>
        <el-descriptions-item label="地点">{{ report.content?.location || '-' }}</el-descriptions-item>
      </el-descriptions>

      <h3 style="margin-top: 24px">检查结果</h3>
      <div class="check-results">
        <div v-for="(item, i) in checkItemsWithResults" :key="i" class="check-item-row">
          <div class="check-item-info">
            <span class="item-num">{{ i + 1 }}.</span>
            <span class="item-name">{{ item.name }}</span>
            <el-tag :type="item.status === 'normal' ? 'success' : 'danger'" size="small">
              {{ item.status === 'normal' ? '正常' : '异常' }}
            </el-tag>
            <span v-if="item.note" class="item-note">{{ item.note }}</span>
          </div>
          <div v-if="item.photos && item.photos.length > 0" class="check-item-photos">
            <el-image
              v-for="(photo, pi) in item.photos"
              :key="pi"
              :src="getPhotoUrl(photo)"
              :preview-src-list="item.photos.map(getPhotoUrl)"
              fit="cover"
              style="width: 100px; height: 100px; margin: 4px;"
            />
          </div>
        </div>
      </div>

      <h3 style="margin-top: 24px" v-if="report.content?.notes">备注</h3>
      <p v-if="report.content?.notes">{{ report.content?.notes }}</p>
    </el-card>

    <el-empty v-else-if="!loading" description="暂无报告">
      <el-button type="primary" @click="generateReport">生成报告</el-button>
    </el-empty>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { reportApi, taskApi } from '../api'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3006/api'

const route = useRoute()
const router = useRouter()
const report = ref(null)
const task = ref(null)
const loading = ref(true)

const checkItemsWithResults = computed(() => {
  if (!task.value) return []
  
  const checkItems = task.value.check_items || []
  const results = report.value?.content?.results || []
  
  return checkItems.map((item, i) => {
    const result = results[i] || { status: 'normal', note: '', photos: [] }
    return {
      name: item,
      status: result.status || 'normal',
      note: result.note || '',
      photos: result.photos || []
    }
  })
})

function formatTime(time) {
  if (!time) return '-'
  return new Date(time).toLocaleString()
}

function getPhotoUrl(photo) {
  if (!photo) return ''
  if (photo.startsWith('http')) return photo
  // 使用 nginx 代理路径
  return `http://122.51.11.2/inspection-uploads/${photo.replace('/uploads/', '')}`
}

async function loadReport() {
  loading.value = true
  try {
    // 获取任务信息
    const taskRes = await taskApi.getDetail(route.params.id)
    task.value = taskRes.data.data

    // 获取报告
    const res = await reportApi.get(route.params.id)
    if (res.data.data) {
      report.value = res.data.data
      if (typeof report.value.content === 'string') {
        report.value.content = JSON.parse(report.value.content)
      }
    }
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

async function generateReport() {
  try {
    const res = await reportApi.generate(route.params.id)
    report.value = res.data.data
    ElMessage.success('报告生成成功')
  } catch (e) {
    ElMessage.error('生成失败')
  }
}

function exportPdf() {
  window.open(`${API_BASE}/reports/${route.params.id}/html`, '_blank')
}

function goBack() {
  router.back()
}

onMounted(() => {
  loadReport()
})
</script>

<style scoped>
.report-page {
  padding: 20px;
}
.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.report-header h2 {
  margin: 0;
}
.header-actions {
  display: flex;
  gap: 8px;
}
.check-results {
  margin-top: 12px;
}
.check-item-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  padding: 12px;
  margin-bottom: 8px;
  background: #fafafa;
  border-radius: 4px;
  border: 1px solid #ebeef5;
}
.check-item-info {
  flex: 1;
  min-width: 200px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.item-num {
  color: #409eff;
  font-weight: bold;
}
.item-name {
  flex: 1;
}
.item-note {
  color: #909399;
  font-size: 13px;
}
.check-item-photos {
  display: flex;
  flex-wrap: wrap;
  margin-left: 16px;
}
</style>