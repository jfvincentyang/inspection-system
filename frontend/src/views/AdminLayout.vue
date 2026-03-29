<template>
  <div class="admin-layout">
    <el-container>
      <el-aside width="200px">
        <div class="logo">
          <h2>📋 巡查系统</h2>
        </div>
        <el-menu :default-active="activeMenu" router>
          <el-menu-item index="/admin/tasks">
            <el-icon><Document /></el-icon>
            <span>任务管理</span>
          </el-menu-item>
          <el-menu-item index="/admin/templates">
            <el-icon><Files /></el-icon>
            <span>任务模板</span>
          </el-menu-item>
          <el-menu-item index="/admin/reports">
            <el-icon><DataAnalysis /></el-icon>
            <span>报告查看</span>
          </el-menu-item>
        </el-menu>
      </el-aside>
      <el-main>
        <router-view />
      </el-main>
    </el-container>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Document, Files, DataAnalysis } from '@element-plus/icons-vue'

const route = useRoute()
const activeMenu = computed(() => route.path)
</script>

<style scoped>
.admin-layout {
  height: 100vh;
}
.el-container {
  height: 100%;
}
.el-aside {
  background: #304156;
  color: #fff;
}
.logo {
  padding: 20px;
  text-align: center;
  color: #fff;
  border-bottom: 1px solid #3a4a5b;
}
.logo h2 {
  margin: 0;
  font-size: 18px;
}
.el-menu {
  border: none;
  background: transparent;
}
:deep(.el-menu-item) {
  color: #bfcbd9;
}
:deep(.el-menu-item:hover),
:deep(.el-menu-item.is-active) {
  background: #263445;
  color: #409eff;
}
</style>