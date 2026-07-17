const $ = (selector) => document.querySelector(selector);

const els = {
  apiBaseInput: $("#api-base-input"),
  reloadButton: $("#reload-button"),
  connectionStatus: $("#connection-status"),
  connectionDetail: $("#connection-detail"),
  loginForm: $("#login-form"),
  loginResult: $("#login-result"),
  summaryCards: $("#summary-cards"),
  projectForm: $("#project-form"),
  projectResult: $("#project-result"),
  projectsPanel: $("#projects-panel"),
  templateForm: $("#template-form"),
  templateResult: $("#template-result"),
  templatesPanel: $("#templates-panel"),
  planForm: $("#plan-form"),
  planResult: $("#plan-result"),
  tasksPanel: $("#tasks-panel"),
  issuesPanel: $("#issues-panel"),
  usernameInput: $("#username-input"),
  passwordInput: $("#password-input"),
  projectNameInput: $("#project-name-input"),
  projectCodeInput: $("#project-code-input"),
  projectRegionInput: $("#project-region-input"),
  projectManagerInput: $("#project-manager-input"),
  projectAreasInput: $("#project-areas-input"),
  templateNameInput: $("#template-name-input"),
  templateVersionInput: $("#template-version-input"),
  templateGroupInput: $("#template-group-input"),
  templateItemsInput: $("#template-items-input"),
  planProjectInput: $("#plan-project-input"),
  planTemplateInput: $("#plan-template-input"),
  planInspectorInput: $("#plan-inspector-input"),
  planDateInput: $("#plan-date-input"),
};

const roleLabels = {
  admin: "系统管理员",
  quality_manager: "品质经理",
  inspector: "巡查员",
  project_manager: "项目经理",
  rectification_owner: "整改责任人",
};

const summaryLabels = [
  ["projectCount", "项目数"],
  ["templateCount", "模板数"],
  ["taskCount", "任务数"],
  ["submittedTaskCount", "已提交任务"],
  ["openIssueCount", "待处理问题"],
  ["closedIssueCount", "已关闭问题"],
];

const state = {
  bootstrap: null,
  currentUser: null,
};

els.apiBaseInput.value = localStorage.getItem("inspection-admin-api-base") || "http://127.0.0.1:4100";
els.planDateInput.value = new Date().toISOString().slice(0, 10);

bindEvents();
void loadBootstrap();

function bindEvents() {
  els.reloadButton.addEventListener("click", () => void loadBootstrap());
  els.loginForm.addEventListener("submit", onLogin);
  els.projectForm.addEventListener("submit", onCreateProject);
  els.templateForm.addEventListener("submit", onCreateTemplate);
  els.planForm.addEventListener("submit", onCreatePlan);
  els.projectsPanel.addEventListener("click", onProjectAction);
  els.templatesPanel.addEventListener("click", onTemplateAction);
  els.tasksPanel.addEventListener("click", onTaskAction);
}

async function loadBootstrap() {
  persistApiBase();
  setConnection("连接中", "正在读取后台数据...", false);

  try {
    const payload = await api("/api/admin/bootstrap");
    state.bootstrap = payload;
    setConnection("已连接", "后台与 API 联调成功。", true);
    renderSummary(payload.summary || {});
    renderProjects(payload.projects || []);
    renderTemplates(payload.templates || []);
    renderTasks(payload.tasks || []);
    renderIssues(payload.issues || []);
    renderPlanOptions(payload);
  } catch (error) {
    state.bootstrap = null;
    setConnection("连接失败", error.message || "请确认 API 已启动。", false);
    renderFailedState(error.message || "暂时无法读取后台数据。");
  }
}

async function onLogin(event) {
  event.preventDefault();
  setPanel(els.loginResult, "正在登录后台...", "muted");

  try {
    const payload = await api("/api/admin/login", {
      method: "POST",
      body: {
        username: els.usernameInput.value.trim(),
        password: els.passwordInput.value.trim(),
      },
    });

    state.currentUser = payload.user;
    els.loginResult.className = "callout success";
    els.loginResult.innerHTML = `
      <p><strong>${h(payload.user.displayName)}</strong> 已登录，当前角色是 <strong>${h(roleLabels[payload.user.role] || payload.user.role)}</strong>。</p>
      <div class="pill-row">${(payload.user.menus || []).map((item) => `<span class="pill">${h(item)}</span>`).join("")}</div>
    `;
  } catch (error) {
    setPanel(els.loginResult, error.message || "后台登录失败");
  }
}

async function onCreateProject(event) {
  event.preventDefault();
  setPanel(els.projectResult, "正在创建项目...", "muted");

  try {
    const payload = await api("/api/admin/projects", {
      method: "POST",
      body: {
        name: els.projectNameInput.value.trim(),
        code: els.projectCodeInput.value.trim(),
        region: els.projectRegionInput.value.trim(),
        managerName: els.projectManagerInput.value.trim(),
        areas: splitList(els.projectAreasInput.value),
      },
    });

    setPanel(els.projectResult, `项目 ${payload.project.name} 创建成功。`, "success");
    els.projectForm.reset();
    await loadBootstrap();
  } catch (error) {
    setPanel(els.projectResult, error.message || "创建项目失败");
  }
}

async function onCreateTemplate(event) {
  event.preventDefault();
  setPanel(els.templateResult, "正在创建模板...", "muted");

  try {
    const payload = await api("/api/admin/templates", {
      method: "POST",
      body: {
        name: els.templateNameInput.value.trim(),
        version: els.templateVersionInput.value.trim(),
        groupName: els.templateGroupInput.value.trim(),
        items: splitList(els.templateItemsInput.value),
      },
    });

    setPanel(els.templateResult, `模板 ${payload.template.name} 创建成功。`, "success");
    els.templateForm.reset();
    els.templateVersionInput.value = "v1";
    await loadBootstrap();
  } catch (error) {
    setPanel(els.templateResult, error.message || "创建模板失败");
  }
}

async function onCreatePlan(event) {
  event.preventDefault();
  setPanel(els.planResult, "正在生成任务...", "muted");

  try {
    const payload = await api("/api/admin/plans", {
      method: "POST",
      body: {
        projectId: els.planProjectInput.value.trim(),
        templateId: els.planTemplateInput.value.trim(),
        inspectorId: els.planInspectorInput.value.trim(),
        plannedDate: els.planDateInput.value.trim(),
      },
    });

    setPanel(els.planResult, `任务 ${payload.task.id} 生成成功。`, "success");
    await loadBootstrap();
  } catch (error) {
    setPanel(els.planResult, error.message || "生成任务失败");
  }
}

async function onProjectAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button || !state.bootstrap) return;

  const projectId = button.dataset.id || "";
  const project = (state.bootstrap.projects || []).find((item) => item.id === projectId);
  if (!project) return;

  const action = button.dataset.action;

  if (action === "publish") {
    await mutate(`/api/admin/projects/${encodeURIComponent(project.id)}/publish`, "POST", null, els.projectResult, `项目 ${project.name} 已发布。`);
    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(`确认删除项目“${project.name}”吗？相关任务和问题也会一并移除。`);
    if (!confirmed) return;
    await mutate(`/api/admin/projects/${encodeURIComponent(project.id)}`, "DELETE", null, els.projectResult, `项目 ${project.name} 已删除。`);
    return;
  }

  if (action === "edit") {
    const nextName = window.prompt("项目名称", project.name);
    if (nextName == null) return;
    const nextCode = window.prompt("项目编码", project.code);
    if (nextCode == null) return;
    const nextRegion = window.prompt("所在城市", project.region);
    if (nextRegion == null) return;
    const nextManager = window.prompt("负责人", project.managerName || "");
    if (nextManager == null) return;
    const nextAreas = window.prompt("区域点位，用中文逗号分隔", (project.areas || []).map((item) => item.name).join("，"));
    if (nextAreas == null) return;

    await mutate(
      `/api/admin/projects/${encodeURIComponent(project.id)}`,
      "PUT",
      {
        name: nextName.trim(),
        code: nextCode.trim(),
        region: nextRegion.trim(),
        managerName: nextManager.trim(),
        areas: splitList(nextAreas),
      },
      els.projectResult,
      `项目 ${nextName.trim()} 已更新。`,
    );
  }
}

async function onTemplateAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button || !state.bootstrap) return;

  const templateId = button.dataset.id || "";
  const template = (state.bootstrap.templates || []).find((item) => item.id === templateId);
  if (!template) return;

  const action = button.dataset.action;

  if (action === "publish") {
    await mutate(`/api/admin/templates/${encodeURIComponent(template.id)}/publish`, "POST", null, els.templateResult, `模板 ${template.name} 已发布。`);
    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(`确认删除模板“${template.name}”吗？`);
    if (!confirmed) return;
    await mutate(`/api/admin/templates/${encodeURIComponent(template.id)}`, "DELETE", null, els.templateResult, `模板 ${template.name} 已删除。`);
    return;
  }

  if (action === "edit") {
    const group = (template.groups || [])[0] || { name: "", items: [] };
    const nextName = window.prompt("模板名称", template.name);
    if (nextName == null) return;
    const nextVersion = window.prompt("版本", template.version || "v1");
    if (nextVersion == null) return;
    const nextGroup = window.prompt("分组名称", group.name);
    if (nextGroup == null) return;
    const nextItems = window.prompt("检查项，用中文逗号分隔", (group.items || []).map((item) => item.name).join("，"));
    if (nextItems == null) return;

    await mutate(
      `/api/admin/templates/${encodeURIComponent(template.id)}`,
      "PUT",
      {
        name: nextName.trim(),
        version: nextVersion.trim(),
        groupName: nextGroup.trim(),
        items: splitList(nextItems),
      },
      els.templateResult,
      `模板 ${nextName.trim()} 已更新。`,
    );
  }
}

async function onTaskAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button || !state.bootstrap) return;

  const taskId = button.dataset.id || "";
  const task = (state.bootstrap.tasks || []).find((item) => item.id === taskId);
  if (!task) return;

  const action = button.dataset.action;

  if (action === "publish") {
    await mutate(`/api/admin/plans/${encodeURIComponent(task.id)}/publish`, "POST", null, els.planResult, `任务 ${task.id} 已发布。`);
    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(`确认删除任务“${task.id}”吗？`);
    if (!confirmed) return;
    await mutate(`/api/admin/plans/${encodeURIComponent(task.id)}`, "DELETE", null, els.planResult, `任务 ${task.id} 已删除。`);
    return;
  }

  if (action === "edit") {
    const nextDate = window.prompt("计划日期", task.plannedDate);
    if (nextDate == null) return;

    await mutate(
      `/api/admin/plans/${encodeURIComponent(task.id)}`,
      "PUT",
      {
        projectId: task.projectId,
        templateId: task.templateId,
        inspectorId: task.inspectorId,
        plannedDate: nextDate.trim(),
      },
      els.planResult,
      `任务 ${task.id} 已更新。`,
    );
  }
}

function renderSummary(summary) {
  els.summaryCards.innerHTML = summaryLabels.map(([key, label]) => `
    <article class="stat-card">
      <span class="card-label">${h(label)}</span>
      <strong>${h(summary[key] ?? 0)}</strong>
    </article>
  `).join("");
}

function renderProjects(projects) {
  els.projectsPanel.innerHTML = projects.length
    ? projects.map((project) => `
      <article class="list-item">
        <div class="item-topline">
          <h3>${h(project.name)}</h3>
          <span class="status-chip ${statusClass(project.status)}">${h(project.status)}</span>
        </div>
        <p>编码：${h(project.code)}，城市：${h(project.region)}</p>
        <p>负责人：${h(project.managerName || project.managerId)}</p>
        <div class="pill-row">${(project.areas || []).map((area) => `<span class="pill">${h(area.name)}</span>`).join("")}</div>
        <div class="action-row">
          <button class="secondary-button" type="button" data-action="edit" data-id="${h(project.id)}">编辑</button>
          <button class="secondary-button" type="button" data-action="delete" data-id="${h(project.id)}">删除</button>
          ${project.status !== "active" ? `<button class="primary-button" type="button" data-action="publish" data-id="${h(project.id)}">发布</button>` : ""}
        </div>
      </article>
    `).join("")
    : renderEmpty("还没有项目，先创建一个试点项目。");
}

function renderTemplates(templates) {
  els.templatesPanel.innerHTML = templates.length
    ? templates.map((template) => `
      <article class="list-item">
        <div class="item-topline">
          <h3>${h(template.name)}</h3>
          <span class="status-chip ${statusClass(template.status)}">${h(template.status)}</span>
        </div>
        <p>版本：${h(template.version || "v1")}</p>
        <div class="pill-row">
          ${(template.groups || []).map((group) => `<span class="pill">${h(group.name)} / ${(group.items || []).length} 项</span>`).join("")}
        </div>
        <div class="action-row">
          <button class="secondary-button" type="button" data-action="edit" data-id="${h(template.id)}">编辑</button>
          <button class="secondary-button" type="button" data-action="delete" data-id="${h(template.id)}">删除</button>
          ${template.status !== "published" ? `<button class="primary-button" type="button" data-action="publish" data-id="${h(template.id)}">发布</button>` : ""}
        </div>
      </article>
    `).join("")
    : renderEmpty("还没有模板，先配置一套巡查模板。");
}

function renderTasks(tasks) {
  els.tasksPanel.innerHTML = tasks.length
    ? tasks.map((task) => `
      <article class="list-item">
        <div class="item-topline">
          <h3>${h(task.projectName || task.projectId)}</h3>
          <span class="status-chip ${statusClass(task.status)}">${h(task.status)}</span>
        </div>
        <p>模板：${h(task.templateName || task.templateId)}</p>
        <p>巡查员：${h(task.inspectorName || task.inspectorId)}</p>
        <p>计划日期：${h(task.plannedDate)}</p>
        <div class="pill-row">
          <span class="pill">${h(task.id)}</span>
          ${task.submittedAt ? `<span class="pill">${h(formatDateTime(task.submittedAt))}</span>` : ""}
        </div>
        <div class="action-row">
          <button class="secondary-button" type="button" data-action="edit" data-id="${h(task.id)}">编辑日期</button>
          <button class="secondary-button" type="button" data-action="delete" data-id="${h(task.id)}">删除</button>
          ${task.status === "draft" ? `<button class="primary-button" type="button" data-action="publish" data-id="${h(task.id)}">发布</button>` : ""}
        </div>
      </article>
    `).join("")
    : renderEmpty("还没有任务，先选择项目和模板生成一条。");
}

function renderIssues(issues) {
  els.issuesPanel.innerHTML = issues.length
    ? issues.map((issue) => `
      <article class="list-item">
        <div class="item-topline">
          <h3>${h(issue.title)}</h3>
          <span class="status-chip ${statusClass(issue.status)}">${h(issue.status)}</span>
        </div>
        <p>${h(issue.description || "暂无描述")}</p>
        <p>责任人：${h(issue.assigneeName || issue.assigneeId)}</p>
        <p>截止时间：${h(formatDateTime(issue.deadlineAt))}</p>
        <div class="pill-row">
          <span class="pill alert">${h(issue.issueLevel)}</span>
          <span class="pill">${h(issue.projectName || issue.projectId)}</span>
          <span class="pill">整改 ${(issue.rectifyRecords || []).length}</span>
          <span class="pill">复查 ${(issue.reviewRecords || []).length}</span>
        </div>
      </article>
    `).join("")
    : renderEmpty("巡查提交后，这里会出现问题台账。");
}

function renderPlanOptions(payload) {
  const projects = (payload.projects || []).filter((item) => item.status === "active" || item.status === "draft");
  const templates = (payload.templates || []).filter((item) => item.status === "published" || item.status === "draft");
  const inspectors = (payload.users || []).filter((item) => item.role === "inspector");

  els.planProjectInput.innerHTML = optionHtml(projects, (item) => item.id, (item) => item.name);
  els.planTemplateInput.innerHTML = optionHtml(templates, (item) => item.id, (item) => item.name);
  els.planInspectorInput.innerHTML = optionHtml(inspectors, (item) => item.id, (item) => item.displayName);
}

async function mutate(path, method, body, panel, successMessage) {
  setPanel(panel, "正在处理...", "muted");

  try {
    await api(path, { method, body });
    setPanel(panel, successMessage, "success");
    await loadBootstrap();
  } catch (error) {
    setPanel(panel, error.message || "操作失败");
  }
}

async function api(path, options = {}) {
  persistApiBase();

  const response = await fetch(`${getApiBase()}${path}`, {
    method: options.method || "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "请求失败");
  }
  return data;
}

function renderFailedState(message) {
  const html = renderEmpty(message);
  els.summaryCards.innerHTML = html;
  els.projectsPanel.innerHTML = html;
  els.templatesPanel.innerHTML = html;
  els.tasksPanel.innerHTML = html;
  els.issuesPanel.innerHTML = html;
  els.planProjectInput.innerHTML = '<option value="">请先连接 API</option>';
  els.planTemplateInput.innerHTML = '<option value="">请先连接 API</option>';
  els.planInspectorInput.innerHTML = '<option value="">请先连接 API</option>';
}

function setConnection(status, detail, online) {
  els.connectionStatus.textContent = status;
  els.connectionDetail.textContent = detail;
  els.connectionStatus.classList.toggle("online", online);
}

function setPanel(panel, message, mode = "") {
  panel.className = `callout${mode === "success" ? " success" : ""}${mode === "muted" ? " muted" : ""}`;
  panel.innerHTML = `<p>${h(message)}</p>`;
}

function optionHtml(items, getValue, getLabel) {
  if (!items.length) {
    return '<option value="">暂无可选项</option>';
  }

  return items.map((item) => `<option value="${h(getValue(item))}">${h(getLabel(item))}</option>`).join("");
}

function splitList(value) {
  return String(value || "")
    .split(/[，,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function renderEmpty(message) {
  return `<p class="empty-state">${h(message)}</p>`;
}

function statusClass(status) {
  if (["active", "published", "closed", "submitted"].includes(status)) return "online";
  if (["pending_rectify", "pending_review", "rejected"].includes(status)) return "warning";
  return "";
}

function formatDateTime(value) {
  if (!value) return "暂无时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function persistApiBase() {
  localStorage.setItem("inspection-admin-api-base", getApiBase());
}

function getApiBase() {
  return els.apiBaseInput.value.trim().replace(/\/+$/, "");
}

function h(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
