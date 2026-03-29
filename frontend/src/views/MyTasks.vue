<template>
  <div class="my-tasks">
    <div class="user-info" v-if="currentUser">
      <span>👋 {{ currentUser.name }}</span>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="待完成" name="pending">
        <div v-for="task in pendingTasks" :key="task.id" class="task-card" @click="goInspect(task)">
          <div class="task-title">{{ task.title }}</div>
          <div class="task-info">
            <span>{{ task.template_name }}</span>
            <span v-if="task.due_date">截止：{{ formatDate(task.due_date) }}</span>
          </div>
          <el-button type="primary" size="small">开始巡查</el-button>
        </div>
        <el-empty v-if="pendingTasks.length === 0" description="暂无待完成任务" />
      </el-tab-pane>
      <el-tab-pane label="已完成" name="completed">
        <div v-for="task in completedTasks" :key="task.id" class="task-card done">
          <div class="task-title">{{ task.title }}</div>
          <div class="task-info">
            <span>{{ task.template_name }}</span>
          </div>
          <el-tag type="success">已完成</el-tag>
        </div>
        <el-empty v-if="completedTasks.length === 0" description="暂无已完成任务" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { taskApi, userApi } from '../api'

const router = useRouter()
const tasks = ref([])
const activeTab = ref('pending')
const currentUser = ref(null)

const pendingTasks = computed(() =>
  tasks.value.filter(t => t.status !== 'completed')
)

const completedTasks = computed(() =>
  tasks.value.filter(t => t.status === 'completed')
)

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString()
}

async function loadTasks() {
  if (!currentUser.value) return
  const res = await taskApi.getList({ assignee_id: currentUser.value.id })
  tasks.value = res.data.data
}

function goInspect(task) {
  router.push(`/mobile/inspect/${task.id}`)
}

onMounted(() => {
  currentUser.value = userApi.getCurrentUser()
  loadTasks()
})
</script>

<style scoped>
.user-info {
  background: white;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 16px;
  font-weight: 500;
}
.task-card {
  background: white;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.task-card.done {
  opacity: 0.7;
}
.task-title {
  font-size: 16px;
  font-weight: 500;
}
.task-info {
  font-size: 12px;
  color: #999;
  display: flex;
  gap: 16px;
}
</style>