import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/admin/tasks'
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('../views/AdminLayout.vue'),
    children: [
      {
        path: 'templates',
        name: 'Templates',
        component: () => import('../views/Templates.vue')
      },
      {
        path: 'tasks',
        name: 'Tasks',
        component: () => import('../views/Tasks.vue')
      },
      {
        path: 'reports',
        name: 'Reports',
        component: () => import('../views/Reports.vue')
      }
    ]
  },
  {
    path: '/mobile',
    name: 'Mobile',
    component: () => import('../views/MobileLayout.vue'),
    children: [
      {
        path: 'my-tasks',
        name: 'MyTasks',
        component: () => import('../views/MyTasks.vue')
      }
    ]
  },
  {
    path: '/mobile/inspect/:id',
    name: 'Inspect',
    component: () => import('../views/Inspect.vue')
  },
  {
    path: '/report/:id',
    name: 'ReportView',
    component: () => import('../views/ReportView.vue')
  }
]

const router = createRouter({
  history: createWebHistory('/inspection/'),
  routes
})

export default router