import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ISSUE_STATUSES,
  MOBILE_STRATEGY_BLUEPRINT,
  PROJECT_STATUSES,
  REVIEW_RESULTS,
  TASK_STATUSES,
  TEMPLATE_STATUSES,
  createDashboardSummary,
  createDemoState,
  createReportSummary,
  getMenusForRole,
  toAdminBootstrapResponseDto,
  toIssueDto,
  toLoginResponseDto,
  toProjectDto,
  toTaskDto,
  toTemplateDto,
  validateAdminLoginRequest,
  validateCreateProjectRequest,
  validateCreateTaskPlanRequest,
  validateCreateTemplateRequest,
  validateInspectionSubmitRequest,
  validateMobileLoginRequest,
  validateRectifyIssueRequest,
  validateReviewIssueRequest,
  validateUpdateProjectRequest,
  validateUpdateTaskPlanRequest,
  validateUpdateTemplateRequest,
} from "../../../packages/contracts/src/index.js";

export function createAppState() {
  return createDemoState();
}

const CREDENTIAL_ENV_BY_USERNAME = Object.freeze({
  admin: "INSPECTION_ADMIN_PASSWORD",
  "quality.manager": "INSPECTION_QUALITY_MANAGER_PASSWORD",
  "inspector.chen": "INSPECTION_INSPECTOR_PASSWORD",
  "project.li": "INSPECTION_PROJECT_MANAGER_PASSWORD",
  "rectify.wang": "INSPECTION_RECTIFICATION_OWNER_PASSWORD",
});

export function loadCredentialsFromEnv(env = process.env) {
  return Object.fromEntries(
    Object.entries(CREDENTIAL_ENV_BY_USERNAME)
      .map(([username, envName]) => [username, String(env[envName] ?? "").trim()])
      .filter(([, password]) => password.length > 0),
  );
}

function authenticateUser(state, credentials, username, password) {
  const configuredPassword = credentials[username];
  if (!configuredPassword) {
    return { configured: false, user: null };
  }

  const user = state.users.find((item) => item.username === username) ?? null;
  return {
    configured: true,
    user: user && configuredPassword === password ? user : null,
  };
}

export function createApiServer({ state = createAppState(), credentials = loadCredentialsFromEnv() } = {}) {
  const sessions = new Map();
  state.uploads = state.uploads ?? [];
  const serviceIndex = {
    ok: true,
    service: "inspection-api",
    message: "Inspection API is running. Use the listed endpoints for admin web and mobile app integration.",
    endpoints: {
      health: "/health",
      adminBootstrap: "/api/admin/bootstrap",
      adminLogin: "/api/admin/login",
      mobileStrategy: "/api/meta/mobile-strategy",
      mobileLogin: "/api/mobile/login",
      mobileTasks: "/api/mobile/tasks?inspectorId=u-inspector-001",
      mobileIssues: "/api/mobile/issues?assigneeId=u-rectify-001",
      taskDetail: "/api/admin/tasks/task-20260328-001",
      issueDetail: "/api/admin/issues/issue-20260328-001",
      reports: "/api/admin/reports/overview",
      uploadImage: "/api/uploads/images",
    },
  };

  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host}`);

      if (request.method === "OPTIONS") {
        return sendEmpty(response, 204);
      }

      if ((url.pathname === "/" || url.pathname === "/api") && request.method === "GET") {
        return sendJson(response, 200, serviceIndex);
      }

      if (url.pathname === "/health" && request.method === "GET") {
        return sendJson(response, 200, { ok: true, service: "inspection-api" });
      }

      if (url.pathname === "/api/meta/mobile-strategy" && request.method === "GET") {
        return sendJson(response, 200, { blueprint: MOBILE_STRATEGY_BLUEPRINT });
      }

      if (url.pathname === "/api/meta/menus" && request.method === "GET") {
        return sendJson(response, 200, {
          role: url.searchParams.get("role") || "",
          menus: getMenusForRole(url.searchParams.get("role") || ""),
        });
      }

      if (url.pathname === "/api/projects" && request.method === "GET") {
        return sendJson(response, 200, { projects: state.projects.map(toProjectDto) });
      }

      if (url.pathname === "/api/templates" && request.method === "GET") {
        return sendJson(response, 200, { templates: state.templates.map(toTemplateDto) });
      }

      if (url.pathname === "/api/tasks" && request.method === "GET") {
        return sendJson(response, 200, { tasks: state.tasks.map(toTaskDto) });
      }

      if (url.pathname === "/api/issues" && request.method === "GET") {
        return sendJson(response, 200, { issues: state.issues.map(toIssueDto) });
      }

      if (url.pathname === "/api/dashboard/summary" && request.method === "GET") {
        return sendJson(response, 200, { summary: createDashboardSummary(state) });
      }

      if (url.pathname === "/api/admin/tasks" && request.method === "GET") {
        const filteredTasks = filterTasks(state.tasks, url.searchParams);
        const pagination = paginate(filteredTasks.map(toTaskDto), url.searchParams);
        return sendJson(response, 200, pagination);
      }

      if (url.pathname === "/api/admin/issues" && request.method === "GET") {
        const filteredIssues = filterIssues(state.issues, url.searchParams);
        const pagination = paginate(filteredIssues.map(toIssueDto), url.searchParams);
        return sendJson(response, 200, pagination);
      }

      if (url.pathname === "/api/admin/reports/overview" && request.method === "GET") {
        return sendJson(response, 200, { report: createReportSummary(state) });
      }

      if (url.pathname === "/api/admin/bootstrap" && request.method === "GET") {
        return sendJson(response, 200, toAdminBootstrapResponseDto(state));
      }

      const adminTaskDetailMatch = request.method === "GET"
        ? url.pathname.match(/^\/api\/admin\/tasks\/([^/]+)$/)
        : null;
      if (adminTaskDetailMatch) {
        const taskId = decodeURIComponent(adminTaskDetailMatch[1]);
        const task = state.tasks.find((item) => item.id === taskId);
        if (!task) {
          return sendJson(response, 404, { error: "Task not found" });
        }

        const template = state.templates.find((item) => item.id === task.templateId) || null;
        const relatedIssues = state.issues.filter((item) => item.taskId === task.id);
        return sendJson(response, 200, {
          task: {
            ...toTaskDto(task),
            results: Array.isArray(task.results) ? task.results : [],
            relatedIssues: relatedIssues.map(toIssueDto),
            template: template ? toTemplateDto(template) : null,
          },
        });
      }

      const adminIssueDetailMatch = request.method === "GET"
        ? url.pathname.match(/^\/api\/admin\/issues\/([^/]+)$/)
        : null;
      if (adminIssueDetailMatch) {
        const issueId = decodeURIComponent(adminIssueDetailMatch[1]);
        const issue = state.issues.find((item) => item.id === issueId);
        if (!issue) {
          return sendJson(response, 404, { error: "Issue not found" });
        }

        const task = state.tasks.find((item) => item.id === issue.taskId) || null;
        return sendJson(response, 200, {
          issue: {
            ...toIssueDto(issue),
            task: task ? toTaskDto(task) : null,
          },
        });
      }

      if (url.pathname === "/api/admin/login" && request.method === "POST") {
        const payload = validateAdminLoginRequest(await readJsonBody(request));
        const username = payload.username;
        const password = payload.password;
        const authentication = authenticateUser(state, credentials, username, password);

        if (!authentication.configured) {
          return sendJson(response, 503, { error: "该账号尚未配置运行时密码" });
        }

        if (!authentication.user) {
          return sendJson(response, 401, { error: "用户名或密码错误" });
        }

        const sessionId = crypto.randomBytes(16).toString("hex");
        sessions.set(sessionId, authentication.user.id);
        return sendJson(response, 200, toLoginResponseDto(authentication.user, sessionId));
      }

      if (url.pathname === "/api/admin/projects" && request.method === "POST") {
        const payload = validateCreateProjectRequest(await readJsonBody(request));
        const projectId = `p-${slugify(payload.code)}-${state.projects.length + 1}`;
        const managerId = `u-project-${slugify(payload.managerName)}`;
        const project = {
          id: projectId,
          code: payload.code,
          name: payload.name,
          region: payload.region,
          status: PROJECT_STATUSES.draft,
          managerId,
          managerName: payload.managerName,
          areas: payload.areas.map((name, index) => ({
            id: `${projectId}-area-${index + 1}`,
            name,
          })),
        };

        state.projects.push(project);
        return sendJson(response, 201, { project: toProjectDto(project) });
      }

      const updateProjectMatch = request.method === "PUT"
        ? url.pathname.match(/^\/api\/admin\/projects\/([^/]+)$/)
        : null;
      if (updateProjectMatch) {
        const projectId = decodeURIComponent(updateProjectMatch[1]);
        const project = state.projects.find((item) => item.id === projectId);
        if (!project) {
          return sendJson(response, 404, { error: "未找到项目" });
        }

        const payload = validateUpdateProjectRequest(await readJsonBody(request));
        project.name = payload.name;
        project.code = payload.code;
        project.region = payload.region;
        project.managerName = payload.managerName;
        project.managerId = `u-project-${slugify(payload.managerName)}`;
        project.areas = payload.areas.map((name, index) => ({
          id: `${project.id}-area-${index + 1}`,
          name,
        }));

        return sendJson(response, 200, { project: toProjectDto(project) });
      }

      const publishProjectMatch = request.method === "POST"
        ? url.pathname.match(/^\/api\/admin\/projects\/([^/]+)\/publish$/)
        : null;
      if (publishProjectMatch) {
        const projectId = decodeURIComponent(publishProjectMatch[1]);
        const project = state.projects.find((item) => item.id === projectId);
        if (!project) {
          return sendJson(response, 404, { error: "未找到项目" });
        }

        project.status = PROJECT_STATUSES.active;
        return sendJson(response, 200, { project: toProjectDto(project) });
      }

      const deleteProjectMatch = request.method === "DELETE"
        ? url.pathname.match(/^\/api\/admin\/projects\/([^/]+)$/)
        : null;
      if (deleteProjectMatch) {
        const projectId = decodeURIComponent(deleteProjectMatch[1]);
        const index = state.projects.findIndex((item) => item.id === projectId);
        if (index < 0) {
          return sendJson(response, 404, { error: "未找到项目" });
        }

        const [deleted] = state.projects.splice(index, 1);
        state.tasks = state.tasks.filter((item) => item.projectId !== projectId);
        state.issues = state.issues.filter((item) => item.projectId !== projectId);
        return sendJson(response, 200, { deleted: toProjectDto(deleted) });
      }

      if (url.pathname === "/api/admin/templates" && request.method === "POST") {
        const payload = validateCreateTemplateRequest(await readJsonBody(request));
        const templateId = `tpl-${slugify(payload.name)}-${state.templates.length + 1}`;
        const template = {
          id: templateId,
          name: payload.name,
          version: payload.version,
          status: TEMPLATE_STATUSES.draft,
          groups: [
            {
              id: `${templateId}-group-1`,
              name: payload.groupName,
              items: payload.items.map((name, index) => ({
                id: `${templateId}-item-${index + 1}`,
                name,
                score: 10,
                riskLevel: index === 0 ? "medium" : "low",
                requirePhoto: true,
                requireRemark: index === 0,
                rectifyHours: 24,
              })),
            },
          ],
        };

        state.templates.push(template);
        return sendJson(response, 201, { template: toTemplateDto(template) });
      }

      const updateTemplateMatch = request.method === "PUT"
        ? url.pathname.match(/^\/api\/admin\/templates\/([^/]+)$/)
        : null;
      if (updateTemplateMatch) {
        const templateId = decodeURIComponent(updateTemplateMatch[1]);
        const template = state.templates.find((item) => item.id === templateId);
        if (!template) {
          return sendJson(response, 404, { error: "未找到模板" });
        }

        const payload = validateUpdateTemplateRequest(await readJsonBody(request));
        template.name = payload.name;
        template.version = payload.version;
        template.groups = [
          {
            id: `${template.id}-group-1`,
            name: payload.groupName,
            items: payload.items.map((name, index) => ({
              id: `${template.id}-item-${index + 1}`,
              name,
              score: 10,
              riskLevel: index === 0 ? "medium" : "low",
              requirePhoto: true,
              requireRemark: index === 0,
              rectifyHours: 24,
            })),
          },
        ];

        return sendJson(response, 200, { template: toTemplateDto(template) });
      }

      const publishTemplateMatch = request.method === "POST"
        ? url.pathname.match(/^\/api\/admin\/templates\/([^/]+)\/publish$/)
        : null;
      if (publishTemplateMatch) {
        const templateId = decodeURIComponent(publishTemplateMatch[1]);
        const template = state.templates.find((item) => item.id === templateId);
        if (!template) {
          return sendJson(response, 404, { error: "未找到模板" });
        }

        template.status = TEMPLATE_STATUSES.published;
        return sendJson(response, 200, { template: toTemplateDto(template) });
      }

      const deleteTemplateMatch = request.method === "DELETE"
        ? url.pathname.match(/^\/api\/admin\/templates\/([^/]+)$/)
        : null;
      if (deleteTemplateMatch) {
        const templateId = decodeURIComponent(deleteTemplateMatch[1]);
        const index = state.templates.findIndex((item) => item.id === templateId);
        if (index < 0) {
          return sendJson(response, 404, { error: "未找到模板" });
        }

        const [deleted] = state.templates.splice(index, 1);
        state.tasks = state.tasks.filter((item) => item.templateId !== templateId);
        return sendJson(response, 200, { deleted: toTemplateDto(deleted) });
      }

      if (url.pathname === "/api/admin/plans" && request.method === "POST") {
        const payload = validateCreateTaskPlanRequest(await readJsonBody(request));
        const project = state.projects.find((item) => item.id === payload.projectId);
        const template = state.templates.find((item) => item.id === payload.tem׾��G����ƭy�length + 1).padStart(3, "0")}`,
          projectId: project.id,
          projectName: project.name,
          templateId: template.id,
          templateName: template.name,
          inspectorId: inspector.id,
          inspectorName: inspector.displayName,
          plannedDate: payload.plannedDate,
          status: TASK_STATUSES.draft,
          totalScore: null,
          submittedAt: null,
          results: [],
        };

        state.tasks.push(task);
        return sendJson(response, 201, { task: toTaskDto(task) });
      }

      const updatePlanMatch = request.method === "PUT"
        ? url.pathname.match(/^\/api\/admin\/plans\/([^/]+)$/)
        : null;
      if (updatePlanMatch) {
        const taskId = decodeURIComponent(updatePlanMatch[1]);
        const task = state.tasks.find((item) => item.id === taskId);
        if (!task) {
          return sendJson(response, 404, { error: "未找到任务计划" });
        }

        const payload = validateUpdateTaskPlanRequest(await readJsonBody(request));
        const project = state.projects.find((item) => item.id === payload.projectId);
        const template = state.templates.find((item) => item.id === payload.templateId);
        const inspector = state.users.find((item) => item.id === payload.inspectorId);

        if (!project || !template || !inspector) {
          return sendJson(response, 404, { error: "任务计划关联数据不存在" });
        }

        task.projectId = project.id;
        task.projectName = project.name;
        task.templateId = template.id;
        task.templateName = template.name;
        task.inspectorId = inspector.id;
        task.inspectorName = inspector.displayName;
        task.plannedDate = payload.plannedDate;

        return sendJson(response, 200, { task: toTaskDto(task) });
      }

      const publishPlanMatch = request.method === "POST"
        ? url.pathname.match(/^\/api\/admin\/plans\/([^/]+)\/publish$/)
        : null;
      if (publishPlanMatch) {
        const taskId = decodeURIComponent(publishPlanMatch[1]);
        const task = state.tasks.find((item) => item.id === taskId);
        if (!task) {
          return sendJson(response, 404, { error: "未找到任务计划" });
        }

        task.status = TASK_STATUSES.pending;
        return sendJson(response, 200, { task: toTaskDto(task) });
      }

      const deletePlanMatch = request.method === "DELETE"
        ? url.pathname.match(/^\/api\/admin\/plans\/([^/]+)$/)
        : null;
      if (deletePlanMatch) {
        const taskId = decodeURIComponent(deletePlanMatch[1]);
        const index = state.tasks.findIndex((item) => item.id === taskId);
        if (index < 0) {
          return sendJson(response, 404, { error: "未找到任务计划" });
        }

        const [deleted] = state.tasks.splice(index, 1);
        state.issues = state.issues.filter((item) => item.taskId !== taskId);
        return sendJson(response, 200, { deleted: toTaskDto(deleted) });
      }

      if (url.pathname === "/api/mobile/login" && request.method === "POST") {
        const payload = validateMobileLoginRequest(await readJsonBody(request));
        const username = payload.username;
        const password = payload.password;
        const authentication = authenticateUser(state, credentials, username, password);

        if (!authentication.configured) {
          return sendJson(response, 503, { error: "该账号尚未配置运行时密码" });
        }

        if (!authentication.user) {
          return sendJson(response, 401, { error: "用户名或密码错误" });
        }

        const sessionId = crypto.randomBytes(16).toString("hex");
        sessions.set(sessionId, authentication.user.id);
        return sendJson(response, 200, toLoginResponseDto(authentication.user, sessionId));
      }

      if (url.pathname === "/api/mobile/tasks" && request.method === "GET") {
        const inspectorId = String(url.searchParams.get("inspectorId") ?? "").trim();
        const tasks = inspectorId
          ? state.tasks.filter((item) => item.inspectorId === inspectorId)
          : state.tasks;
        return sendJson(response, 200, {
          tasks: tasks
            .filter((item) => item.status !== TASK_STATUSES.draft)
            .map(toTaskDto),
        });
      }

      const mobileTaskDetailMatch = request.method === "GET"
        ? url.pathname.match(/^\/api\/mobile\/tasks\/([^/]+)$/)
        : null;
      if (mobileTaskDetailMatch) {
        const taskId = decodeURIComponent(mobileTaskDetailMatch[1]);
        const task = state.tasks.find((item) => item.id === taskId);
        if (!task) {
          return sendJson(response, 404, { error: "Task not found" });
        }

        const template = state.templates.find((item) => item.id === task.templateId) || null;
        return sendJson(response, 200, {
          task: {
            ...toTaskDto(task),
            results: Array.isArray(task.results) ? task.results : [],
            template: template ? toTemplateDto(template) : null,
          },
        });
      }

      if (url.pathname === "/api/mobile/issues" && request.method === "GET") {
        const assigneeId = String(url.searchParams.get("assigneeId") ?? "").trim();
        const issues = assigneeId
          ? state.issues.filter((item) => item.assigneeId === assigneeId)
          : state.issues;
        return sendJson(response, 200, { issues: issues.map(toIssueDto) });
      }

      const mobileIssueDetailMatch = request.method === "GET"
        ? url.pathname.match(/^\/api\/mobile\/issues\/([^/]+)$/)
        : null;
      if (mobileIssueDetailMatch) {
        const issueId = decodeURIComponent(mobileIssueDetailMatch[1]);
        const issue = state.issues.find((item) => item.id === issueId);
        if (!issue) {
          return sendJson(response, 404, { error: "Issue not found" });
        }

        return sendJson(response, 200, { issue: toIssueDto(issue) });
      }

      if (url.pathname === "/api/uploads/images" && request.method === "POST") {
        const payload = await readJsonBody(request);
        const fileName = String(payload.fileName ?? "").trim();
        const dataUrl = String(payload.dataUrl ?? "").trim();

        if (!fileName || !dataUrl.startsWith("data:image/")) {
          return sendJson(response, 400, { error: "Invalid image upload payload" });
        }

        const attachment = {
          id: `upload-${Date.now()}-${state.uploads.length + 1}`,
          name: fileName,
          url: dataUrl,
          createdAt: new Date().toISOString(),
        };
        state.uploads.push(attachment);
        return sendJson(response, 201, { attachment });
      }

      if (url.pathname === "/api/mobile/inspections/submit" && request.method === "POST") {
        const payload = validateInspectionSubmitRequest(await readJsonBody(request));
        const task = state.tasks.find((item) => item.id === payload.taskId);

        if (!task) {
          return sendJson(response, 404, { error: "未找到巡查任务" });
        }

        const failedResults = payload.results.filter((item) => item.result === "fail");
        task.status = TASK_STATUSES.submitted;
        task.submittedAt = new Date().toISOString();
        task.totalScore = payload.results.reduce((sum, item) => sum + Number(item.scoreDelta ?? 0), 0);
        task.results = payload.results;

        const generatedIssues = failedResults.map((item, index) => {
          const issueId = `issue-${Date.now()}-${index + 1}`;
          const issue = {
            id: issueId,
            taskId: task.id,
            projectId: task.projectId,
            projectName: task.projectName,
            itemId: item.itemId,
            title: item.title || "巡查异常项",
            issueLevel: item.issueLevel,
            description: item.description || "巡查发现异常，待整改。",
            assigneeId: item.assigneeId || "u-rectify-001",
            assigneeName: item.assigneeId === "u-project-001" ? "李项目" : "王整改",
            discoveredBy: payload.inspectorId || task.inspectorId,
            discoveredByName: task.inspectorName,
            discoveredAt: task.submittedAt,
            deadlineAt: buildDeadline(item.deadlineHours),
            status: ISSUE_STATUSES.pendingRectify,
            location: item.location || null,
            attachments: item.attachments,
            rectifyRecords: [],
            reviewRecords: [],
          };

          state.issues.push(issue);
          return issue;
        });

        return sendJson(response, 200, {
          ok: true,
          task: toTaskDto(task),
          generatedIssueCount: generatedIssues.length,
          generatedIssues: generatedIssues.map(toIssueDto),
        });
      }

      const rectifyMatch = request.method === "POST"
        ? url.pathname.match(/^\/api\/mobile\/issues\/([^/]+)\/rectify$/)
        : null;
      if (rectifyMatch) {
        const issueId = decodeURIComponent(rectifyMatch[1]);
        const issue = state.issues.find((item) => item.id === issueId);
        if (!issue) {
          return sendJson(response, 404, { error: "未找到问题单" });
        }

        const payload = validateRectifyIssueRequest(await readJsonBody(request));
        const record = {
          id: `rectify-${Date.now()}`,
          submitterId: payload.submitterId || issue.assigneeId,
          description: payload.description || "已完成整改",
          attachments: payload.attachments,
          submittedAt: new Date().toISOString(),
        };

        issue.status = ISSUE_STATUSES.pendingReview;
        issue.rectifyRecords.push(record);
        return sendJson(response, 200, { ok: true, issue: toIssueDto(issue), record });
      }

      const reviewMatch = request.method === "POST"
        ? url.pathname.match(/^\/api\/mobile\/issues\/([^/]+)\/review$/)
        : null;
      if (reviewMatch) {
        const issueId = decodeURIComponent(reviewMatch[1]);
        const issue = state.issues.find((item) => item.id === issueId);
        if (!issue) {
          return sendJson(response, 404, { error: "未找到问题单" });
        }

        const payload = validateReviewIssueRequest(await readJsonBody(request));
        const result = payload.result === REVIEW_RESULTS.reject ? REVIEW_RESULTS.reject : REVIEW_RESULTS.pass;
        const record = {
          id: `review-${Date.now()}`,
          reviewerId: payload.reviewerId || "u-qm-001",
          result,
          comment: payload.comment,
          reviewedAt: new Date().toISOString(),
        };

        issue.reviewRecords.push(record);
        issue.status = result === REVIEW_RESULTS.pass ? ISSUE_STATUSES.closed : ISSUE_STATUSES.rejected;
        return sendJson(response, 200, { ok: true, issue: toIssueDto(issue), record });
      }

      return sendJson(response, 404, { error: "Route not found" });
    } catch (error) {
      return sendJson(response, error.statusCode ?? 500, { error: error.message || "Server error" });
    }
  });
}

function buildDeadline(deadlineHours) {
  const hours = Number(deadlineHours ?? 24);
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function filterTasks(tasks, searchParams) {
  const status = String(searchParams.get("status") ?? "").trim();
  const projectId = String(searchParams.get("projectId") ?? "").trim();
  const templateId = String(searchParams.get("templateId") ?? "").trim();
  const keyword = String(searchParams.get("keyword") ?? "").trim().toLowerCase();

  return tasks.filter((item) => {
    if (status && item.status !== status) {
      return false;
    }
    if (projectId && item.projectId !== projectId) {
      return false;
    }
    if (templateId && item.templateId !== templateId) {
      return false;
    }
    if (keyword) {
      const haystack = [item.id, item.projectName, item.templateName, item.inspectorName].join(" ").toLowerCase();
      if (!haystack.includes(keyword)) {
        return false;
      }
    }
    return true;
  });
}

function filterIssues(issues, searchParams) {
  const status = String(searchParams.get("status") ?? "").trim();
  const projectId = String(searchParams.get("projectId") ?? "").trim();
  const issueLevel = String(searchParams.get("issueLevel") ?? "").trim();
  const keyword = String(searchParams.get("keyword") ?? "").trim().toLowerCase();

  return issues.filter((item) => {
    if (status && item.status !== status) {
      return false;
    }
    if (projectId && item.projectId !== projectId) {
      return false;
    }
    if (issueLevel && item.issueLevel !== issueLevel) {
      return false;
    }
    if (keyword) {
      const haystack = [item.id, item.title, item.description, item.assigneeName].join(" ").toLowerCase();
      if (!haystack.includes(keyword)) {
        return false;
      }
    }
    return true;
  });
}

function paginate(items, searchParams) {
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") ?? 6) || 6));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages,
  };
}

function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "item";
}

async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) {
    return {};
  }

  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error("请求体必须是合法 JSON");
    error.statusCode = 400;
    throw error;
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  response.end(JSON.stringify(payload));
}

function sendEmpty(response, statusCode) {
  response.writeHead(statusCode, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Cache-Control": "no-store",
  });
  response.end();
}

const currentFilePath = fileURLToPath(import.meta.url);
const entryFilePath = process.argv[1] ? path.resolve(process.argv[1]) : "";

if (entryFilePath && currentFilePath === entryFilePath) {
  const port = Number(process.env.PORT || 4100);
  const server = createApiServer();
  server.listen(port, () => {
    console.log(`Inspection API listening on http://localhost:${port}`);
  });
}
