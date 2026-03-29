<template>
  <div class="mobile-layout">
    <div class="mobile-header">
      <h2>📋 巡查任务</h2>
    </div>
    <div class="mobile-content">
      <router-view />
    </div>
    <div class="mobile-nav">
      <router-link to="/mobile/my-tasks" class="nav-item">
        <span>📋</span>
        <span>我的任务</span>
      </router-link>
    </div>
  </div>
</template>

<script setup>
</script>

<style scoped>
.mobile-layout {
  min-height: 100vh;
  background: #f5f7fa;
  display: flex;
  flex-direction: column;
}
.mobile-header {
  background: #409eff;
  color: white;
  padding: 16px;
  text-align: center;
}
.mobile-header h2 {
  margin: 0;
  font-size: 18px;
}
.mobile-content {
  flex: 1;
  padding: 16px;
  padding-bottom: 70px;
}
.mobile-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: white;
  display: flex;
  border-top: 1px solid #eee;
  z-index: 50;
}
.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px;
  color: #666;
  text-decoration: none;
}
.nav-item.router-link-active {
  color: #409eff;
}
</style>