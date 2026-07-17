import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  INSPECTION_RESULTS,
  ISSUE_STATUSES,
  MOBILE_STRATEGY_BLUEPRINT,
  REVIEW_RESULTS,
  TASK_STATUSES,
  createDashboardSummary,
  createDemoState,
  getMenusForRole,
  validateCreateProjectRequest,
  validateCreateTaskPlanRequest,
  validateCreateTemplateRequest,
  toAdminBootstrapResponseDto,
  validateAdminLoginRequest,
  validateInspectionSubmitRequest,
  validateRectifyIssueRequest,
  validateReviewIssueRequest,
} from "../src/index.js";

test("mobile strategy blueprint keeps android app as phase-one recommendation", () => {
  assert.equal(MOBILE_STRATEGY_BLUEPRINT.finalRecommendation.currentPhase, "安卓 App");
  assert.match(MOBILE_STRATEGY_BLUEPRINT.summary, /安卓 App/);
});

test("demo state exposes projects, templates, tasks and issues", () => {
  const state = createDemoState();
  assert.equal(state.projects.length, 1);
  assert.equal(state.templates.length, 1);
  assert.equal(state.tasks[0].status, TASK_STATUSES.pending);
  assert.equal(state.issues[0].status, ISSUE_STATUSES.pendingRectify);
});

test("demo users do not embed passwords", () => {
  const state = createDemoState();
  assert.ok(state.users.every((user) => !Object.hasOwn(user, "password")));
});

test("dashboard summary counts open and closed issues", () => {
  const state = createDemoState();
  state.tasks[0].status = TASK_STATUSES.submitted;
  state.issues[0].status = ISSUE_STATUSES.closed;

  const summary = createDashboardSummary(state);
  assert.equal(summary.submittedTaskCount, 1);
  assert.equal(summary.closedIssueCount, 1);
  assert.equal(summary.openIssueCount, 0);
});

test("role menus are returned by backend-facing helper", () => {
  assert.deepEqual(getMenusForRole("inspector"), ["home", "tasks", "issues", "messages"]);
});

test("admin login dto requires username and password", () => {
  const password = randomUUID();
  const payload = validateAdminLoginRequest({
    username: " quality.manager ",
    password: ` ${password} `,
  });

  assert.equal(payload.username, "quality.manager");
  assert.equal(payload.password, password);
});

test("inspection submit dto validates nested result items", () => {
  const payload = validateInspectionSubmitRequest({
    taskId: "task-20260328-001",
    inspectorId: "u-inspector-001",
    results: [
      {
        itemId: "item-fire-passage",
        result: INSPECTION_RESULTS.fail,
        scoreDelta: 0,
        issueLevel: "high",
        title: "消防通道堆物",
        description: "需要清理",
        attachments: [{ id: "att-1", name: "photo.jpg" }],
      },
    ],
  });

  assert.equal(payload.results[0].result, "fail");
  assert.equal(payload.results[0].attachments[0].name, "photo.jpg");
});

test("rectify and review dto validators normalize request payload", () => {
  const rectify = validateRectifyIssueRequest({
    submitterId: "u-rectify-001",
    description: "已完成整改",
    attachments: [{ id: "att-2", name: "after.jpg" }],
  });
  const review = validateReviewIssueRequest({
    reviewerId: "u-qm-001",
    result: REVIEW_RESULTS.pass,
    comment: "通过",
  });

  assert.equal(rectify.attachments.length, 1);
  assert.equal(review.result, "pass");
});

test("create project and template dto validators require list fields", () => {
  const project = validateCreateProjectRequest({
    name: "嘉丰花园二期",
    code: "JF-HQ-02",
    region: "上海",
    managerName: "赵项目",
    areas: ["大堂", "地下车库"],
  });
  const template = validateCreateTemplateRequest({
    name: "消防专项巡查",
    version: "v2",
    groupName: "消防设备",
    items: ["灭火器压力正常", "消火栓无遮挡"],
  });

  assert.equal(project.areas.length, 2);
  assert.equal(template.items[0], "灭火器压力正常");
});

test("create task plan dto validator normalizes required ids", () => {
  const taskPlan = validateCreateTaskPlanRequest({
    projectId: " p-jf-hq ",
    templateId: " tpl-daily-quality ",
    inspectorId: " u-inspector-001 ",
    plannedDate: "2026-03-29",
  });

  assert.equal(taskPlan.projectId, "p-jf-hq");
  assert.equal(taskPlan.inspectorId, "u-inspector-001");
});

test("admin bootstrap dto returns normalized payload shape", () => {
  const payload = toAdminBootstrapResponseDto(createDemoState());
  assert.equal(payload.users[0].displayName, "系统管理员");
  assert.equal(payload.projects[0].managerName, "李项目");
  assert.equal(payload.templates[0].groups[0].items[0].score, 10);
  assert.equal(payload.tasks[0].projectName, "嘉丰花园");
  assert.equal(payload.issues[0].assigneeName, "王整改");
});
