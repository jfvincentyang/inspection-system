const $ = (selector) => document.querySelector(selector);

const els = {
  apiBaseInput: $("#api-base-input"),
  loginForm: $("#mobile-login-form"),
  loginResult: $("#mobile-login-result"),
  accountButtons: $("#mobile-account-buttons"),
  refreshButton: $("#mobile-refresh-button"),
  homePanel: $("#mobile-home-panel"),
  tasksPanel: $("#mobile-tasks-panel"),
  taskDetailPanel: $("#mobile-task-detail-panel"),
  issuesPanel: $("#mobile-issues-panel"),
  issueDetailPanel: $("#mobile-issue-detail-panel"),
  inspectionForm: $("#inspection-submit-form"),
  inspectionTaskSelect: $("#inspection-task-select"),
  inspectionTitleInput: $("#inspection-title-input"),
  inspectionDescriptionInput: $("#inspection-description-input"),
  inspectionPhotoInput: $("#inspection-photo-input"),
  inspectionPhotoPreview: $("#inspection-photo-preview"),
  inspectionHint: $("#inspection-form-hint"),
  inspectionResult: $("#inspection-submit-result"),
  rectifyForm: $("#rectify-form"),
  rectifyIssueSelect: $("#rectify-issue-select"),
  rectifyDescriptionInput: $("#rectify-description-input"),
  rectifyPhotoInput: $("#rectify-photo-input"),
  rectifyPhotoPreview: $("#rectify-photo-preview"),
  rectifyHint: $("#rectify-form-hint"),
  rectifyResult: $("#rectify-result"),
  reviewForm: $("#review-form"),
  reviewIssueSelect: $("#review-issue-select"),
  reviewResultSelect: $("#review-result-select"),
  reviewCommentInput: $("#review-comment-input"),
  reviewHint: $("#review-form-hint"),
  reviewResult: $("#review-result"),
  usernameInput: $("#mobile-username-input"),
  passwordInput: $("#mobile-password-input"),
};

const demoAccounts = [
  { label: "巡查员", username: "inspector.chen" },
  { label: "整改责任人", username: "rectify.wang" },
  { label: "品质经理", username: "quality.manager" },
];

const roleLabels = {
  inspector: "巡查员",
  rectification_owner: "整改责任人",
  quality_manager: "品质经理",
  project_manager: "项目经理",
  admin: "系统管理员",
};

const state = {
  currentUser: null,
  tasks: [],
  issues: [],
};

els.apiBaseInput.value = localStorage.getItem("inspection-mobile-api-base") || "http://127.0.0.1:4100";

renderAccountButtons();
bindEvents();
renderAll();

function bindEvents() {
  els.loginForm.addEventListener("submit", onLogin);
  els.accountButtons.addEventListener("click", onQuickLogin);
  els.refreshButton.addEventListener("click", () => void refreshData());
  els.tasksPanel.addEventListener("click", onTaskClick);
  els.issuesPanel.addEventListener("click", onIssueClick);
  els.inspectionForm.addEventListener("submit", onInspectionSubmit);
  els.rectifyForm.addEventListener("submit", onRectifySubmit);
  els.reviewForm.addEventListener("submit", onReviewSubmit);
  els.inspectionPhotoInput.addEventListener("change", () => renderPreview(els.inspectionPhotoPreview, els.inspectionPhotoInput.files));
  els.rectifyPhotoInput.addEventListener("change", () => renderPreview(els.rectifyPhotoPreview, els.rectifyPhotoInput.files));
}

function renderAccountButtons() {
  els.accountButtons.innerHTML = demoAccounts.map((item) => `
    <button class="chip-button" type="button" data-username="${h(item.username)}">
      ${h(item.label)}
    </button>
  `).join("");
}

async function onLogin(event) {
  event.preventDefault();
  await login(els.usernameInput.value.trim(), els.passwordInput.value.trim());
}

async function onQuickLogin(event) {
  const button = event.target.closest("[data-username]");
  if (!button) return;

  const username = button.dataset.username || "";
  els.usernameInput.value = username;
  els.passwordInput.value = "";
  els.passwordInput.focus();
}

async function login(username, password) {
  persistApiBase();
  setPanel(els.loginResult, "正在登录移动端...", "muted");

  try {
    const payload = await api("/api/mobile/login", {
      method: "POST",
      body: { username, password },
    });

    state.currentUser = payload.user;
    els.loginResult.className = "callout success";
    els.loginResult.innerHTML = `
      <p><strong>${h(payload.user.displayName)}</strong> 已登录，当前角色是 <strong>${h(roleLabels[payload.user.role] || payload.user.role)}</strong>。</p>
      <div class="pill-row">${(payload.user.menus || []).map((item) => `<span class="pill">${h(item)}</span>`).join("")}</div>
    `;

    await refreshData();
  } catch (error) {
    setPanel(els.loginResult, error.message || "移动端登录失败");
  }
}

async function refreshData() {
  if (!state.currentUser) {
    renderAll();
    return;
  }

  try {
    const [taskPayload, issuePayload] = await Promise.all([
      api(buildTaskPath(state.currentUser)),
      api(buildIssuePath(state.currentUser)),
    ]);

    state.tasks = taskPayload.tasks || [];
    state.issues = issuePayload.issues || [];
    renderAll();
  } catch (error) {
    renderAll(error.message || "刷新移动端数据失败");
  }
}

async function onTaskClick(event) {
  const card = event.target.closest("[data-task-id]");
  if (!card) return;

  try {
    const payload = await api(`/api/mobile/tasks/${encodeURIComponent(card.dataset.taskId || "")}`);
    renderTaskDetail(payload.task);
  } catch (error) {
    els.taskDetailPanel.innerHTML = renderEmpty(error.message || "读取任务详情失败");
  }
}

async function onIssueClick(event) {
  const card = event.target.closest("[data-issue-id]");
  if (!card) return;

  try {
    const payload = await api(`/api/mobile/issues/${encodeURIComponent(card.dataset.issueId || "")}`);
    renderIssueDetail(payload.issue);
  } catch (error) {
    els.issueDetailPanel.innerHTML = renderEmpty(error.message || "读取问题详情失败");
  }
}

async function onInspectionSubmit(event) {
  event.preventDefault();
  if (!state.currentUser) return setPanel(els.inspectionResult, "请先登录移动端。");
  if (state.currentUser.role !== "inspector") return setPanel(els.inspectionResult, "请使用巡查员账号提交巡查。");

  const taskId = els.inspectionTaskSelect.value;
  if (!taskId) return setPanel(els.inspectionResult, "当前没有可提交的巡查任务。");

  setPanel(els.inspectionResult, "正在提交巡查结果...", "muted");

  try {
    const attachments = await uploadFiles(els.inspectionPhotoInput.files, "inspection");
    const payload = await api("/api/mobile/inspections/submit", {
      method: "POST",
      body: {
        taskId,
        inspectorId: state.currentUser.id,
        results: [
          {
            itemId: "item-lobby-clean",
            result: "pass",
            scoreDelta: 10,
          },
          {
            itemId: "item-fire-passage",
            result: "fail",
            scoreDelta: 0,
            issueLevel: "high",
            title: els.inspectionTitleInput.value.trim(),
            description: els.inspectionDescriptionInput.value.trim(),
            deadlineHours: 4,
            attachments,
            location: { areaId: "a-elevator", lat: 31.2304, lng: 121.4737 },
          },
        ],
      },
    });

    setPanel(els.inspectionResult, `巡查提交成功，生成问题单 ${payload.generatedIssueCount} 条。`, "success");
    resetFileInput(els.inspectionPhotoInput, els.inspectionPhotoPreview);
    await refreshData();
  } catch (error) {
    setPanel(els.inspectionResult, error.message || "巡查提交失败");
  }
}

async function onRectifySubmit(event) {
  event.preventDefault();
  if (!state.currentUser) return setPanel(els.rectifyResult, "请先登录移动端。");
  if (state.currentUser.role !== "rectification_owner") return setPanel(els.rectifyResult, "请使用整改责任人账号提交整改。");

  const issueId = els.rectifyIssueSelect.value;
  if (!issueId) return setPanel(els.rectifyResult, "当前没有可整改的问题。");

  setPanel(els.rectifyResult, "正在提交整改...", "muted");

  try {
    const attachments = await uploadFiles(els.rectifyPhotoInput.files, "rectify");
    const payload = await api(`/api/mobile/issues/${encodeURIComponent(issueId)}/rectify`, {
      method: "POST",
      body: {
        submitterId: state.currentUser.id,
        description: els.rectifyDescriptionInput.value.trim(),
        attachments,
      },
    });

    setPanel(els.rectifyResult, `整改提交成功，问题状态更新为 ${payload.issue.status}。`, "success");
    resetFileInput(els.rectifyPhotoInput, els.rectifyPhotoPreview);
    await refreshData();
  } catch (error) {
    setPanel(els.rectifyResult, error.message || "整改提交失败");
  }
}

async function onReviewSubmit(event) {
  event.preventDefault();
  if (!state.currentUser) return setPanel(els.reviewResult, "请先登录移动端。");
  if (state.currentUser.role !== "quality_manager") return setPanel(els.reviewResult, "请使用品质经理账号提交复查。");

  const issueId = els.reviewIssueSelect.value;
  if (!issueId) return setPanel(els.reviewResult, "当前没有可复查的问题。");

  setPanel(els.reviewResult, "正在提交复查...", "muted");

  try {
    const payload = await api(`/api/mobile/issues/${encodeURIComponent(issueId)}/review`, {
      method: "POST",
      body: {
        reviewerId: state.currentUser.id,
        result: els.reviewResultSelect.value,
        comment: els.reviewCommentInput.value.trim(),
      },
    });

    setPanel(els.reviewResult, `复查提交成功，问题状态更新为 ${payload.issue.status}。`, "success");
    await refreshData();
  } catch (error) {
    setPanel(els.reviewResult, error.message || "复查提交失败");
  }
}

function renderAll(message = "") {
  renderHome(message);
  renderTasks();
  renderIssues();
  renderActionOptions();
  syncActionState();
}

function renderHome(message = "") {
  if (!state.currentUser) {
    els.homePanel.innerHTML = renderEmpty(message || "登录后可查看当前待办。");
    return;
  }

  els.homePanel.innerHTML = `
    <article class="mobile-item">
      <h3>${h(state.currentUser.displayName)}</h3>
      <p>角色：${h(roleLabels[state.currentUser.role] || state.currentUser.role)}</p>
      <div class="pill-row">
        <span class="pill">任务 ${h(state.tasks.length)}</span>
        <span class="pill warn">问题 ${h(state.issues.length)}</span>
        <span class="pill">巡查待办 ${h(getInspectionTasks().length)}</span>
        <span class="pill">整改待办 ${h(getRectifyIssues().length)}</span>
        <span class="pill">复查待办 ${h(getReviewIssues().length)}</span>
      </div>
      <p>${h(getNextStepText())}</p>
    </article>
  `;
}

function renderTasks() {
  els.tasksPanel.innerHTML = state.tasks.length
    ? state.tasks.map((task) => `
      <article class="mobile-item" data-task-id="${h(task.id)}">
        <h3>${h(task.projectName || task.projectId)}</h3>
        <p>模板：${h(task.templateName || task.templateId)}</p>
        <p>计划日期：${h(task.plannedDate)}</p>
        <div class="pill-row">
          <span class="pill">${h(task.status)}</span>
          <span class="pill">${h(task.id)}</span>
        </div>
      </article>
    `).join("")
    : renderEmpty("当前没有可显示的任务。");
}

function renderIssues() {
  els.issuesPanel.innerHTML = state.issues.length
    ? state.issues.map((issue) => `
      <article class="mobile-item" data-issue-id="${h(issue.id)}">
        <h3>${h(issue.title)}</h3>
        <p>${h(issue.description || "暂无描述")}</p>
        <p>责任人：${h(issue.assigneeName || issue.assigneeId)}</p>
        <div class="pill-row">
          <span class="pill warn">${h(issue.issueLevel)}</span>
          <span class="pill">${h(issue.status)}</span>
          <span class="pill">整改 ${(issue.rectifyRecords || []).length}</span>
          <span class="pill">复查 ${(issue.reviewRecords || []).length}</span>
        </div>
      </article>
    `).join("")
    : renderEmpty("当前没有可显示的问题。");
}

function renderTaskDetail(task) {
  const templateGroups = task?.template?.groups || [];
  const results = task?.results || [];

  els.taskDetailPanel.innerHTML = `
    <h3>${h(task.projectName || task.projectId)}</h3>
    <p>任务编号：${h(task.id)}</p>
    <p>模板：${h(task.templateName || task.templateId)}</p>
    <div class="detail-block">
      <h4>模板分组</h4>
      ${templateGroups.length
        ? templateGroups.map((group) => `
          <div class="mobile-item">
            <h3>${h(group.name)}</h3>
            <p>${h((group.items || []).map((item) => item.name).join("、"))}</p>
          </div>
        `).join("")
        : renderEmpty("暂无模板详情。")}
    </div>
    <div class="detail-block">
      <h4>已提交结果</h4>
      ${results.length
        ? results.map((item) => `
          <div class="mobile-item">
            <h3>${h(item.itemId)}</h3>
            <p>结果：${h(item.result)}</p>
          </div>
        `).join("")
        : renderEmpty("这条任务还没有提交结果。")}
    </div>
  `;
}

function renderIssueDetail(issue) {
  els.issueDetailPanel.innerHTML = `
    <h3>${h(issue.title)}</h3>
    <p>${h(issue.description || "暂无描述")}</p>
    <p>责任人：${h(issue.assigneeName || issue.assigneeId)}，状态：${h(issue.status)}</p>
    <div class="detail-block">
      <h4>发现附件</h4>
      ${renderAttachmentLinks(issue.attachments || [])}
    </div>
    <div class="detail-block">
      <h4>整改记录</h4>
      ${renderRecordList(issue.rectifyRecords || [], "description", "submittedAt")}
    </div>
    <div class="detail-block">
      <h4>复查记录</h4>
      ${renderRecordList(issue.reviewRecords || [], "result", "reviewedAt")}
    </div>
  `;
}

function renderActionOptions() {
  els.inspectionTaskSelect.innerHTML = optionHtml(getInspectionTasks(), (item) => item.id, (item) => `${item.projectName || item.projectId} / ${item.plannedDate}`);
  els.rectifyIssueSelect.innerHTML = optionHtml(getRectifyIssues(), (item) => item.id, (item) => `${item.title} / ${item.status}`);
  els.reviewIssueSelect.innerHTML = optionHtml(getReviewIssues(), (item) => item.id, (item) => `${item.title} / ${item.status}`);
}

function syncActionState() {
  const inspectionEnabled = state.currentUser?.role === "inspector" && getInspectionTasks().length > 0;
  const rectifyEnabled = state.currentUser?.role === "rectification_owner" && getRectifyIssues().length > 0;
  const reviewEnabled = state.currentUser?.role === "quality_manager" && getReviewIssues().length > 0;

  toggleForm(els.inspectionForm, inspectionEnabled);
  toggleForm(els.rectifyForm, rectifyEnabled);
  toggleForm(els.reviewForm, reviewEnabled);

  els.inspectionHint.textContent = inspectionEnabled
    ? "当前已有待执行任务，提交后会自动生成问题单。"
    : "请使用巡查员账号，并确保后台已经发布任务。";
  els.rectifyHint.textContent = rectifyEnabled
    ? "当前已有待整改问题，提交后会流转到待复查。"
    : "请使用整改责任人账号，并确保已经生成问题单。";
  els.reviewHint.textContent = reviewEnabled
    ? "当前已有待复查问题，提交后即可关闭或驳回。"
    : "请使用品质经理账号，并确保已有待复查问题。";
}

function toggleForm(form, enabled) {
  Array.from(form.elements).forEach((element) => {
    element.disabled = !enabled;
  });
}

function getInspectionTasks() {
  return state.tasks.filter((item) => item.status === "pending" || item.status === "in_progress");
}

function getRectifyIssues() {
  if (state.currentUser?.role !== "rectification_owner") return [];
  return state.issues.filter((item) => (item.status === "pending_rectify" || item.status === "rejected") && item.assigneeId === state.currentUser.id);
}

function getReviewIssues() {
  if (state.currentUser?.role !== "quality_manager") return [];
  return state.issues.filter((item) => item.status === "pending_review");
}

function getNextStepText() {
  if (!state.currentUser) return "请先登录。";
  if (state.currentUser.role === "inspector") {
    return getInspectionTasks().length ? "先提交一条带异常的巡查结果。" : "当前没有待执行任务，先回后台发布任务。";
  }
  if (state.currentUser.role === "rectification_owner") {
    return getRectifyIssues().length ? "选择一条问题提交整改说明。" : "当前没有待整改问题，先让巡查员提交问题。";
  }
  if (state.currentUser.role === "quality_manager") {
    return getReviewIssues().length ? "选择一条问题完成复查关闭。" : "当前没有待复查问题，先等待整改提交。";
  }
  return "当前角色主要用于查看数据。";
}

function buildTaskPath(user) {
  return user.role === "inspector"
    ? `/api/mobile/tasks?inspectorId=${encodeURIComponent(user.id)}`
    : "/api/mobile/tasks";
}

function buildIssuePath(user) {
  return user.role === "rectification_owner"
    ? `/api/mobile/issues?assigneeId=${encodeURIComponent(user.id)}`
    : "/api/mobile/issues";
}

async function uploadFiles(fileList, prefix) {
  const files = Array.from(fileList || []);
  const attachments = [];

  for (const file of files) {
    const dataUrl = await readFileAsDataUrl(file);
    const payload = await api("/api/uploads/images", {
      method: "POST",
      body: {
        fileName: `${prefix}-${file.name}`,
        dataUrl,
      },
    });
    attachments.push(payload.attachment);
  }

  return attachments;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.readAsDataURL(file);
  });
}

function renderPreview(target, files) {
  const list = Array.from(files || []);
  target.innerHTML = list.length
    ? list.map((file) => `<span class="photo-chip">${h(file.name)}</span>`).join("")
    : "";
}

function resetFileInput(input, preview) {
  input.value = "";
  preview.innerHTML = "";
}

function renderAttachmentLinks(items) {
  return items.length
    ? items.map((item) => `<a class="attachment-link" href="${h(item.url || "#")}" target="_blank" rel="noreferrer">${h(item.name)}</a>`).join("")
    : renderEmpty("暂无附件。");
}

function renderRecordList(items, textKey, timeKey) {
  return items.length
    ? items.map((item) => `
      <div class="mobile-item">
        <h3>${h(item[textKey] || "-")}</h3>
        <p>${h(formatDateTime(item[timeKey]))}</p>
      </div>
    `).join("")
    : renderEmpty("暂无记录。");
}

function optionHtml(items, getValue, getLabel) {
  if (!items.length) {
    return '<option value="">暂无可选项</option>';
  }

  return items.map((item) => `<option value="${h(getValue(item))}">${h(getLabel(item))}</option>`).join("");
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

function setPanel(panel, message, mode = "") {
  panel.className = `callout${mode === "success" ? " success" : ""}${mode === "muted" ? " muted" : ""}`;
  panel.innerHTML = `<p>${h(message)}</p>`;
}

function persistApiBase() {
  localStorage.setItem("inspection-mobile-api-base", getApiBase());
}

function getApiBase() {
  return els.apiBaseInput.value.trim().replace(/\/+$/, "");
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

function renderEmpty(message) {
  return `<p class="empty-state">${h(message)}</p>`;
}

function h(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
