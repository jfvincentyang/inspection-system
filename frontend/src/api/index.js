import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3006/api'

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000
})

// 获取当前用户（从URL参数或localStorage）
function getCurrentUser() {
  const params = new URLSearchParams(window.location.search)
  const uid = params.get('uid')
  const name = params.get('name')

  if (uid && name) {
    const user = { id: parseInt(uid), name: decodeURIComponent(name) }
    localStorage.setItem('currentUser', JSON.stringify(user))
    return user
  }

  const stored = localStorage.getItem('currentUser')
  if (stored) {
    return JSON.parse(stored)
  }

  return { id: 1, name: '测试用户' }
}

// 用户
export const userApi = {
  login: (data) => api.post('/users/login', data),
  getList: () => api.get('/users'),
  getCurrentUser
}

// 企微
export const wecomApi = {
  getOAuthUrl: (redirect) => api.get('/wecom/oauth-url', { params: { redirect } }),
  login: (code) => api.post('/wecom/login', { code }),
  sendTaskNotice: (data) => api.post('/wecom/send-task-notice', data)
}

// 模板
export const templateApi = {
  getList: () => api.get('/templates'),
  create: (data) => api.post('/templates', data),
  update: (id, data) => api.put(`/templates/${id}`, data),
  delete: (id) => api.delete(`/templates/${id}`)
}

// 任务
export const taskApi = {
  getList: (params) => api.get('/tasks', { params }),
  getDetail: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  updateStatus: (id, status) => api.put(`/tasks/${id}/status`, { status })
}

// 巡查记录
export const recordApi = {
  submit: (formData) => api.post('/records', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  get: (taskId) => api.get(`/records/${taskId}`)
}

// 报告
export const reportApi = {
  get: (taskId) => api.get(`/reports/${taskId}`),
  generate: (taskId) => api.post(`/reports/generate/${taskId}`)
}

// 统计
export const statsApi = {
  get: () => api.get('/stats')
}

export default api