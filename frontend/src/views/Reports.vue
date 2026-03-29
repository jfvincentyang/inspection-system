<template>
  <div class="reports-page">
    <el-card>
      <template #header>
        <span>报告列表</span>
      </template>

      <el-table :data="reports" style="width: 100%">
        <el-table-column prop="title" label="任务名称" />
        <el-table-column prop="inspector_name" label="巡查员" width="120" />
        <el-table-column prop="submitted_at" label="提交时间" width="180">
          <template #default="{ row }">
            {{ new Date(row.submitted_at).toLocaleString() }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="viewReport(row)">查看报告</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { taskApi, recordApi } from '../api'

const router = useRouter()
const reports = ref([])

async function loadReports() {
  const res = await taskApi.getList({ status: 'completed' })
  reports.value = res.data.data
}

function viewReport(row) {
  router.push(`/report/${row.id}`)
}

onMounted(() => {
  loadReports()
})
</script>