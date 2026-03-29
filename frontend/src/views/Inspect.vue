<template>
  <div class="inspect-page">
    <div class="task-header">
      <h3>{{ task?.title }}</h3>
      <p>{{ task?.template_name }}</p>
    </div>

    <div class="check-list" v-if="checkItems.length > 0">
      <div v-for="(item, index) in checkItems" :key="index" class="check-item">
        <div class="item-header">
          <span class="item-num">{{ index + 1 }}.</span>
          <span class="item-name">{{ item }}</span>
        </div>
        <div class="item-content">
          <el-radio-group v-model="results[index].status">
            <el-radio label="normal">正常</el-radio>
            <el-radio label="abnormal">异常</el-radio>
          </el-radio-group>
          <el-input
            v-model="results[index].note"
            placeholder="备注（可选）"
            style="margin-top: 8px"
          />
          <div class="photo-upload">
            <el-upload
              v-model:file-list="results[index].photos"
              action="#"
              list-type="picture-card"
              :auto-upload="false"
              accept="image/*"
              :on-preview="previewPhoto"
            >
              <el-icon><Plus /></el-icon>
            </el-upload>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="loading">
      <p>加载中...</p>
    </div>

    <div class="submit-bar">
      <el-button size="large" @click="goBack">取消</el-button>
      <el-button size="large" type="primary" @click="submitInspect" :loading="submitting">提交巡查结果</el-button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { taskApi, recordApi, userApi } from '../api'
import Compressor from 'compressorjs'

const route = useRoute()
const router = useRouter()
const task = ref(null)
const checkItems = ref([])
const results = ref([])
const submitting = ref(false)

async function loadTask() {
  const res = await taskApi.getDetail(route.params.id)
  task.value = res.data.data
  checkItems.value = res.data.data.check_items || []

  // 初始化结果数组
  results.value = checkItems.value.map(() => ({
    status: 'normal',
    note: '',
    photos: []
  }))
}

function previewPhoto(file) {
  window.open(file.url)
}

function goBack() {
  router.back()
}

// 压缩图片
function compressImage(file) {
  return new Promise((resolve) => {
    new Compressor(file, {
      quality: 0.6,
      maxWidth: 1280,
      maxHeight: 1280,
      convertSize: 500000, // 超过500KB转JPEG
      success(result) {
        resolve(result)
      },
      error() {
        // 压缩失败则返回原文件
        resolve(file)
      }
    })
  })
}

async function submitInspect() {
  submitting.value = true

  try {
    const user = userApi.getCurrentUser()
    const formData = new FormData()
    formData.append('task_id', route.params.id)
    formData.append('inspector_id', user.id)

    // 收集并压缩所有照片
    ElMessage.info('正在压缩图片...')
    const photoFiles = []
    const photoIndexes = []
    
    for (let i = 0; i < results.value.length; i++) {
      const r = results.value[i]
      for (const photo of r.photos) {
        if (photo.raw) {
          // 压缩图片
          const compressed = await compressImage(photo.raw)
          photoFiles.push(compressed)
          photoIndexes.push(i)
        }
      }
    }

    // 添加照片文件
    photoFiles.forEach(file => {
      formData.append('photos', file)
    })

    // 添加照片索引映射
    formData.append('photo_indexes', JSON.stringify(photoIndexes))

    // 添加检查结果
    formData.append('results', JSON.stringify(results.value.map(r => ({
      status: r.status,
      note: r.note
    }))))

    formData.append('notes', '')

    ElMessage.info('正在提交...')
    await recordApi.submit(formData)
    ElMessage.success('提交成功')
    router.push('/mobile/my-tasks')
  } catch (e) {
    ElMessage.error('提交失败')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadTask()
})
</script>

<style scoped>
.inspect-page {
  padding: 16px;
  padding-bottom: 100px;
  background: #f5f7fa;
  min-height: 100vh;
}
.task-header {
  background: white;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 16px;
}
.task-header h3 {
  margin: 0 0 8px;
}
.task-header p {
  margin: 0;
  color: #999;
  font-size: 14px;
}
.check-item {
  background: white;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
}
.item-header {
  font-weight: 500;
  margin-bottom: 12px;
}
.item-num {
  color: #409eff;
  margin-right: 8px;
}
.item-content {
  padding-left: 24px;
}
.photo-upload {
  margin-top: 12px;
}
.loading {
  text-align: center;
  padding: 40px;
  color: #999;
}
.submit-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: white;
  padding: 16px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  box-shadow: 0 -2px 10px rgba(0,0,0,0.1);
  z-index: 1000;
}
</style>