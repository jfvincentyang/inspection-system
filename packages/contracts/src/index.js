export const USER_ROLES = Object.freeze({
  admin: "admin",
  qualityManager: "quality_manager",
  inspector: "inspector",
  projectManager: "project_manager",
  rectificationOwner: "rectification_owner",
});

export const TASK_STATUSES = Object.freeze({
  draft: "draft",
  pending: "pending",
  inProgress: "in_progress",
  submitted: "submitted",
});

export const PROJECT_STATUSES = Object.freeze({
  draft: "draft",
  active: "active",
  archived: "archived",
});

export const TEMPLATE_STATUSES = Object.freeze({
  draft: "draft",
  published: "published",
  archived: "archived",
});

export const ISSUE_STATUSES = Object.freeze({
  pendingRectify: "pending_rectify",
  rectifying: "rectifying",
  pendingReview: "pending_review",
  rejected: "rejected",
  closed: "closed",
});

export const REVIEW_RESULTS = Object.freeze({
  pass: "pass",
  reject: "reject",
});

export const ISSUE_LEVELS = Object.freeze({
  low: "low",
  medium: "medium",
  high: "high",
});

export const INSPECTION_RESULTS = Object.freeze({
  pass: "pass",
  fail: "fail",
  na: "na",
});

export const NOTICE_TYPES = Object.freeze({
  todo: "todo",
  overdue: "overdue",
  summary: "summary",
  alert: "alert",
});

export const MOBILE_STRATEGY_BLUEPRINT = Object.freeze({
  summary: "一期优先安卓 App，后端与后台按移动端无关方式设计，待域名与 HTTPS 条件成熟后再评估微信小程序。",
  optionComparison: [
    {
      id: "android_app",
      label: "安卓 App",
      pros: [
        "不依赖合法域名即可启动内测和试点",
        "拍照、定位、离线缓存、断点续传更稳定",
        "适合巡查专用机或公司统一配发手机",
        "对弱网、地下室、机房等场景更友好",
      ],
      cons: [
        "需要安装包分发",
        "后续升级需要发新版",
        "员工自带手机可能不愿安装",
      ],
    },
    {
      id: "wechat_mini_program",
      label: "微信小程序",
      pros: [
        "员工上手快，无需安装",
        "分享和传播更方便",
        "后续结合微信通知与服务号更自然",
      ],
      cons: [
        "依赖合法域名和 HTTPS",
        "文件上传、接口请求、图片访问受平台规则约束",
        "弱网和离线能力不如 App 灵活",
        "平台审核和配置项更多",
      ],
    },
  ],
  finalRecommendation: {
    currentPhase: "安卓 App",
    nextPhase: "微信小程序待评估",
    architectureRules: [
      "后端 API 不绑定 App 专属协议",
      "文件上传、登录、消息、任务、问题、整改、复查接口保持通用",
      "前端权限与菜单由后端返回，避免未来重写大量逻辑",
      "所有页面流程按移动端共用业务模型设计",
    ],
  },
  implementationDefaults: {
    login: [
      "一期 App 使用手机号/工号加密码或验证码登录",
      "二期小程序切换微信登录并做员工绑定",
    ],
    messaging: [
      "一期以 App 内消息为主，短信为辅",
      "二期可增加订阅消息或服务通知",
    ],
    attachments: [
      "统一上传到业务后端或对象存储",
      "不依赖端侧特定云存储接口",
    ],
    capture: [
      "定位与拍照字段结构统一",
      "端侧实现可替换，后端不感知 App 或小程序差异",
    ],
  },
});

export const API_MENU_BY_ROLE = Object.freeze({
  [USER_ROLES.admin]: ["dashboard", "projects", "templates", "tasks", "issues", "reports", "system"],
  [USER_ROLES.qualityManager]: ["dashboard", "projects", "templates", "tasks", "issues", "reviews", "reports"],
  [USER_ROLES.inspector]: ["home", "tasks", "issues", "messages"],
  [USER_ROLES.projectManager]: ["home", "issues", "reports"],
  [USER_ROLES.rectificationOwner]: ["home", "issues", "messages"],
});

export const DTO_NAMES = Object.freeze({
  adminLoginRequest: "AdminLoginRequestDto",
  loginResponse: "LoginResponseDto",
  createProjectRequest: "CreateProjectRequestDto",
  updateProjectRequest: "UpdateProjectRequestDto",
  createTemplateRequest: "CreateTemplateRequestDto",
  updateTemplateRequest: "UpdateTemplateRequestDto",
  createTaskPlanRequest: "CreateTaskPlanRequestDto",
  updateTaskPlanRequest: "UpdateTaskPlanRequestDto",
  inspectionSubmitRequest: "InspectionSubmitRequestDto",
  inspectionSubmitResponse: "InspectionSubmitResponseDto",
  rectifyIssueRequest: "RectifyIssueRequestDto",
  reviewIssueRequest: "ReviewIssueRequestDto",
  adminBootstrapResponse: "AdminBootstrapResponseDto",
  project: "ProjectDto",
  template: "InspectionTemplateDto",
  task: "InspectionTaskDto",
  issue: "IssueDto",
});

export function createDemoState() {
  const users = [
    {
      id: "u-admin",
      username: "admin",
      displayName: "系统管理员",
      role: USER_ROLES.admin,
      projectIds: ["p-jf-hq"],
    },
    {
      id: "u-qm-001",
      username: "quality.manager",
      displayName: "品质经理",
      role: USER_ROLES.qualityManager,
      projectIds: ["p-jf-hq"],
    },
    {
      id: "u-inspector-001",
      username: "inspector.chen",
      displayName: "陈巡查",
      role: USER_ROLES.inspector,
      projectIds: ["p-jf-hq"],
    },
    {
      id: "u-project-001",
      username: "project.li",
      displayName: "李项目",
      role: USER_ROLES.projectManager,
      projectIds: ["p-jf-hq"],
    },
    {
      id: "u-rectify-001",
      username: "rectify.wang",
      displayName: "王整改",
      role: USER_ROLES.rectificationOwner,
      projectIds: ["p-jf-hq"],
    },
  ];

  const projects = [
    {
      id: "p-jf-hq",
      code: "JF-HQ",
      name: "嘉丰花园",
      region: "上海",
      status: PROJECT_STATUSES.active,
      managerId: "u-project-001",
      managerName: "李项目",
      areas: [
        { id: "a-lobby", name: "1号楼大堂" },
        { id: "a-elevator", name: "电梯厅" },
        { id: "a-garbage", name: "垃圾厢房" },
      ],
    },
  ];

  const templates = [
    {
      id: "tpl-daily-quality",
      name: "日常品质巡查",
      version: "v1",
      status: TEMPLATE_STATUSES.published,
      groups: [
        {
          id: "grp-public",
          name: "公共环境",
          items: [
            {
              id: "item-lobby-clean",
              name: "大堂地面洁净",
              score: 10,
              riskLevel: ISSUE_LEVELS.medium,
              requirePhoto: true,
              requireRemark: false,
              rectifyHours: 24,
            },
            {
              id: "item-fire-passage",
              name: "消防通道畅通",
              score: 15,
              riskLevel: ISSUE_LEVELS.high,
              requirePhoto: true,
              requireRemark: true,
              rectifyHours: 4,
            },
          ],
        },
        {
          id: "grp-equipment",
          name: "设施设备",
          items: [
            {
              id: "item-elevator-sign",
              name: "电梯巡检标识完整",
              score: 8,
              riskLevel: ISSUE_LEVELS.medium,
              requirePhoto: false,
              requireRemark: false,
              rectifyHours: 24,
            },
          ],
        },
      ],
    },
  ];

  const tasks = [
    {
      id: "task-20260328-001",
      projectId: "p-jf-hq",
      projectName: "嘉丰花园",
      templateId: "tpl-daily-quality",
      templateName: "日常品质巡查",
      inspectorId: "u-inspector-001",
      inspectorName: "陈巡查",
      plannedDate: "2026-03-28",
      status: TASK_STATUSES.pending,
      totalScore: null,
      submittedAt: null,
    },
  ];

  const issues = [
    {
      id: "issue-20260328-001",
      taskId: "task-20260328-000",
      projectId: "p-jf-hq",
      projectName: "嘉丰花园",
      itemId: "item-garbage-overflow",
      title: "垃圾厢房堆放超出警戒线",
      issueLevel: ISSUE_LEVELS.medium,
      description: "垃圾厢房外溢，需要当日清理并恢复标识。",
      assigneeId: "u-rectify-001",
      assigneeName: "王整改",
      discoveredBy: "u-inspector-001",
      discoveredByName: "陈巡查",
      discoveredAt: "2026-03-28T08:00:00.000Z",
      deadlineAt: "2026-03-29T08:00:00.000Z",
      status: ISSUE_STATUSES.pendingRectify,
      location: { areaId: "a-garbage", lat: 31.2304, lng: 121.4737 },
      attachments: [{ id: "att-001", name: "garbage-room.jpg", url: "data:image/jpeg;base64,ZmFrZQ==" }],
      rectifyRecords: [],
      reviewRecords: [],
    },
  ];

  const notices = [
    {
      id: "notice-001",
      userId: "u-rectify-001",
      type: NOTICE_TYPES.todo,
      title: "待整改问题 1 条",
      content: "请在 24 小时内完成垃圾厢房问题整改。",
      readFlag: false,
    },
  ];

  return { users, projects, templates, tasks, issues, notices };
}

export function createDashboardSummary(state) {
  const tasks = state.tasks ?? [];
  const issues = state.issues ?? [];
  const closedIssues = issues.filter((item) => item.status === ISSUE_STATUSES.closed).length;
  const submittedTasks = tasks.filter((item) => item.status === TASK_STATUSES.submitted).length;

  return {
    projectCount: (state.projects ?? []).length,
    templateCount: (state.templates ?? []).length,
    taskCount: tasks.length,
    submittedTaskCount: submittedTasks,
    issueCount: issues.length,
    openIssueCount: issues.length - closedIssues,
    closedIssueCount: closedIssues,
  };
}

export function createReportSummary(state) {
  const summary = createDashboardSummary(state);
  const tasks = state.tasks ?? [];
  const issues = state.issues ?? [];
  const overdueCount = issues.filter((item) => item.status !== ISSUE_STATUSES.closed && new Date(item.deadlineAt).getTime() < Date.now()).length;
  const issueByStatus = countBy(issues, (item) => item.status);
  const issueByLevel = countBy(issues, (item) => item.issueLevel);
  const taskByStatus = countBy(tasks, (item) => item.status);
  const projectStats = (state.projects ?? []).map((project) => {
    const projectTasks = tasks.filter((item) => item.projectId === project.id);
    const projectIssues = issues.filter((item) => item.projectId === project.id);
    const projectClosedIssues = projectIssues.filter((item) => item.status === ISSUE_STATUSES.closed).length;

    return {
      projectId: String(project.id),
      projectName: String(project.name),
      taskCount: projectTasks.length,
      submittedTaskCount: projectTasks.filter((item) => item.status === TASK_STATUSES.submitted).length,
      issueCount: projectIssues.length,
      closedIssueCount: projectClosedIssues,
      openIssueCount: projectIssues.length - projectClosedIssues,
    };
  });

  return {
    summary,
    overdueCount,
    issueByStatus,
    issueByLevel,
    taskByStatus,
    projectStats,
  };
}

export function getMenusForRole(role) {
  return API_MENU_BY_ROLE[role] ?? [];
}

export function validateAdminLoginRequest(payload) {
  return {
    username: requireTrimmedString(payload?.username, "username"),
    password: requireTrimmedString(payload?.password, "password"),
  };
}

export function validateMobileLoginRequest(payload) {
  return validateAdminLoginRequest(payload);
}

export function validateInspectionSubmitRequest(payload) {
  const taskId = requireTrimmedString(payload?.taskId, "taskId");
  const inspectorId = requireTrimmedString(payload?.inspectorId, "inspectorId");
  const rawResults = requireArray(payload?.results, "results");

  if (rawResults.length === 0) {
    throw validationError("results 至少需要包含一条检查结果");
  }

  const results = rawResults.map((item, index) => validateInspectionResult(item, index));

  return { taskId, inspectorId, results };
}

export function validateCreateProjectRequest(payload) {
  const areas = requireStringArray(payload?.areas, "areas");

  if (areas.length === 0) {
    throw validationError("areas 至少需要包含一个区域点位");
  }

  return {
    name: requireTrimmedString(payload?.name, "name"),
    code: requireTrimmedString(payload?.code, "code"),
    region: requireTrimmedString(payload?.region, "region"),
    managerName: requireTrimmedString(payload?.managerName, "managerName"),
    areas,
  };
}

export function validateUpdateProjectRequest(payload) {
  return validateCreateProjectRequest(payload);
}

export function validateCreateTemplateRequest(payload) {
  const items = requireStringArray(payload?.items, "items");

  if (items.length === 0) {
    throw validationError("items 至少需要包含一个检查项");
  }

  return {
    name: requireTrimmedString(payload?.name, "name"),
    version: optionalTrimmedString(payload?.version) || "v1",
    groupName: requireTrimmedString(payload?.groupName, "groupName"),
    items,
  };
}

export function validateUpdateTemplateRequest(payload) {
  return validateCreateTemplateRequest(payload);
}

export function validateCreateTaskPlanRequest(payload) {
  return {
    projectId: requireTrimmedString(payload?.projectId, "projectId"),
    templateId: requireTrimmedString(payload?.templateId, "templateId"),
    inspectorId: requireTrimmedString(payload?.inspectorId, "inspectorId"),
    plannedDate: requireTrimmedString(payload?.plannedDate, "plannedDate"),
  };
}

export function validateUpdateTaskPlanRequest(payload) {
  return validateCreateTaskPlanRequest(payload);
}

export function validateRectifyIssueRequest(payload) {
  return {
    submitterId: requireTrimmedString(payload?.submitterId, "submitterId"),
    description: requireTrimmedString(payload?.description, "description"),
    attachments: optionalAttachments(payload?.attachments),
  };
}

export function validateReviewIssueRequest(payload) {
  const result = requireEnum(payload?.result, REVIEW_RESULTS, "result");

  return {
    reviewerId: requireTrimmedString(payload?.reviewerId, "reviewerId"),
    result,
    comment: optionalTrimmedString(payload?.comment),
  };
}

export function toProjectDto(project) {
  return {
    id: String(project.id),
    code: String(project.code),
    name: String(project.name),
    region: String(project.region),
    status: String(project.status),
    managerId: String(project.managerId),
    managerName: String(project.managerName ?? ""),
    areas: (project.areas ?? []).map((area) => ({
      id: String(area.id),
      name: String(area.name),
    })),
  };
}

export function toTemplateDto(template) {
  return {
    id: String(template.id),
    name: String(template.name),
    version: String(template.version ?? "v1"),
    status: String(template.status ?? "draft"),
    groups: (template.groups ?? []).map((group) => ({
      id: String(group.id),
      name: String(group.name),
      items: (group.items ?? []).map((item) => ({
        id: String(item.id),
        name: String(item.name),
        score: Number(item.score ?? 0),
        riskLevel: String(item.riskLevel ?? ISSUE_LEVELS.medium),
        requirePhoto: Boolean(item.requirePhoto),
        requireRemark: Boolean(item.requireRemark),
        rectifyHours: Number(item.rectifyHours ?? 24),
      })),
    })),
  };
}

export function toTaskDto(task) {
  return {
    id: String(task.id),
    projectId: String(task.projectId),
    projectName: String(task.projectName ?? ""),
    templateId: String(task.templateId),
    templateName: String(task.templateName ?? ""),
    inspectorId: String(task.inspectorId),
    inspectorName: String(task.inspectorName ?? ""),
    plannedDate: String(task.plannedDate),
    status: String(task.status),
    totalScore: task.totalScore == null ? null : Number(task.totalScore),
    submittedAt: task.submittedAt ? String(task.submittedAt) : null,
  };
}

export function toIssueDto(issue) {
  return {
    id: String(issue.id),
    taskId: String(issue.taskId),
    projectId: String(issue.projectId),
    projectName: String(issue.projectName ?? ""),
    itemId: String(issue.itemId),
    title: String(issue.title),
    issueLevel: String(issue.issueLevel),
    description: String(issue.description ?? ""),
    assigneeId: String(issue.assigneeId),
    assigneeName: String(issue.assigneeName ?? ""),
    discoveredBy: String(issue.discoveredBy),
    discoveredByName: String(issue.discoveredByName ?? ""),
    discoveredAt: String(issue.discoveredAt),
    deadlineAt: String(issue.deadlineAt),
    status: String(issue.status),
    location: issue.location
      ? {
          areaId: issue.location.areaId ? String(issue.location.areaId) : "",
          lat: numberOrNull(issue.location.lat),
          lng: numberOrNull(issue.location.lng),
        }
      : null,
    attachments: optionalAttachments(issue.attachments),
    rectifyRecords: (issue.rectifyRecords ?? []).map((record) => ({
      id: String(record.id),
      submitterId: String(record.submitterId),
      description: String(record.description),
      attachments: optionalAttachments(record.attachments),
      submittedAt: String(record.submittedAt),
    })),
    reviewRecords: (issue.reviewRecords ?? []).map((record) => ({
      id: String(record.id),
      reviewerId: String(record.reviewerId),
      result: String(record.result),
      comment: String(record.comment ?? ""),
      reviewedAt: String(record.reviewedAt),
    })),
  };
}

export function toLoginResponseDto(user, token) {
  return {
    token: String(token),
    user: {
      id: String(user.id),
      displayName: String(user.displayName),
      role: String(user.role),
      projectIds: [...(user.projectIds ?? [])].map((item) => String(item)),
      menus: getMenusForRole(user.role),
    },
  };
}

export function toAdminBootstrapResponseDto(state) {
  return {
    summary: createDashboardSummary(state),
    users: (state.users ?? []).map((user) => ({
      id: String(user.id),
      displayName: String(user.displayName),
      username: String(user.username),
      role: String(user.role),
      projectIds: [...(user.projectIds ?? [])].map((item) => String(item)),
    })),
    projects: (state.projects ?? []).map(toProjectDto),
    templates: (state.templates ?? []).map(toTemplateDto),
    tasks: (state.tasks ?? []).map(toTaskDto),
    issues: (state.issues ?? []).map(toIssueDto),
    blueprint: MOBILE_STRATEGY_BLUEPRINT,
  };
}

function validateInspectionResult(item, index) {
  const result = requireEnum(item?.result, INSPECTION_RESULTS, `results[${index}].result`);
  const issueLevel = item?.issueLevel == null
    ? ISSUE_LEVELS.medium
    : requireEnum(item.issueLevel, ISSUE_LEVELS, `results[${index}].issueLevel`);

  return {
    itemId: requireTrimmedString(item?.itemId, `results[${index}].itemId`),
    result,
    scoreDelta: requireNumber(item?.scoreDelta, `results[${index}].scoreDelta`),
    title: optionalTrimmedString(item?.title),
    description: optionalTrimmedString(item?.description),
    issueLevel,
    assigneeId: optionalTrimmedString(item?.assigneeId),
    deadlineHours: optionalNumber(item?.deadlineHours),
    attachments: optionalAttachments(item?.attachments),
    location: optionalLocation(item?.location, index),
  };
}

function optionalLocation(value, index) {
  if (value == null) {
    return null;
  }

  if (typeof value !== "object") {
    throw validationError(`results[${index}].location 必须是对象`);
  }

  return {
    areaId: optionalTrimmedString(value.areaId),
    lat: optionalNumber(value.lat),
    lng: optionalNumber(value.lng),
  };
}

function optionalAttachments(value) {
  if (value == null) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw validationError("attachments 必须是数组");
  }

  return value.map((item, index) => ({
    id: requireTrimmedString(item?.id, `attachments[${index}].id`),
    name: requireTrimmedString(item?.name, `attachments[${index}].name`),
    url: optionalTrimmedString(item?.url),
  }));
}

function countBy(items, getKey) {
  return items.reduce((accumulator, item) => {
    const key = String(getKey(item) ?? "unknown");
    accumulator[key] = Number(accumulator[key] ?? 0) + 1;
    return accumulator;
  }, {});
}

function requireTrimmedString(value, field) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw validationError(`${field} 不能为空`);
  }
  return normalized;
}

function optionalTrimmedString(value) {
  const normalized = String(value ?? "").trim();
  return normalized || "";
}

function requireNumber(value, field) {
  const normalized = Number(value);
  if (!Number.isFinite(normalized)) {
    throw validationError(`${field} 必须是数字`);
  }
  return normalized;
}

function optionalNumber(value) {
  if (value == null || value === "") {
    return null;
  }

  const normalized = Number(value);
  if (!Number.isFinite(normalized)) {
    throw validationError("字段必须是数字");
  }
  return normalized;
}

function numberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function requireArray(value, field) {
  if (!Array.isArray(value)) {
    throw validationError(`${field} 必须是数组`);
  }
  return value;
}

function requireStringArray(value, field) {
  if (!Array.isArray(value)) {
    throw validationError(`${field} 必须是数组`);
  }

  return value
    .map((item, index) => requireTrimmedString(item, `${field}[${index}]`))
    .filter(Boolean);
}

function requireEnum(value, enumObject, field) {
  const allowed = Object.values(enumObject);
  if (!allowed.includes(value)) {
    throw validationError(`${field} 不合法`);
  }
  return value;
}

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}
