import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createApiServer } from "../src/server.js";

async function withServer(run, options = {}) {
  const server = createApiServer(options);
  await new Promise((resolve) => server.listen(0, resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

test("health endpoint responds successfully", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
  });
});

test("root endpoint returns a helpful service index", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/`);
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
    assert.equal(payload.service, "inspection-api");
    assert.equal(payload.endpoints.adminBootstrap, "/api/admin/bootstrap");
  });
});

test("login is unavailable when no runtime password is configured", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "quality.manager",
        password: randomUUID(),
      }),
    });

    assert.equal(response.status, 503);
  });
});

test("mobile login returns menus for the logged-in role", async () => {
  const password = randomUUID();
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/mobile/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "inspector.chen",
        password,
      }),
    });

    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.user.role, "inspector");
    assert.deepEqual(payload.user.menus, ["home", "tasks", "issues", "messages"]);
  }, { credentials: { "inspector.chen": password } });
});

test("admin bootstrap returns dashboard and blueprint payload", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/admin/bootstrap`);
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(payload.summary.projectCount, 1);
    assert.equal(payload.projects.length, 1);
    assert.equal(payload.templates.length, 1);
    assert.equal(payload.blueprint.finalRecommendation.currentPhase, "安卓 App");
  });
});

test("admin login accepts quality manager credentials", async () => {
  const password = randomUUID();
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "quality.manager",
        password,
      }),
    });

    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.user.role, "quality_manager");
    assert.ok(payload.user.menus.includes("reviews"));
  }, { credentials: { "quality.manager": password } });
});

test("admin can create project, template and task plan", async () => {
  await withServer(async (baseUrl) => {
    const projectResponse = await fetch(`${baseUrl}/api/admin/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "嘉丰花园二期",
        code: "JF-HQ-02",
        region: "上海",
        managerName: "赵项目",
        areas: ["2号楼大堂", "地下车库"],
      }),
    });
    const projectPayload = await projectResponse.json();
    assert.equal(projectResponse.status, 201);
    assert.equal(projectPayload.project.name, "嘉丰花园二期");
    assert.equal(projectPayload.project.status, "draft");

    const templateResponse = await fetch(`${baseUrl}/api/admin/templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "消防专项巡查",
        version: "v2",
        groupName: "消防设备",
        items: ["灭火器压力正常", "消火栓无遮挡"],
      }),
    });
    const templatePayload = await templateResponse.json();
    assert.equal(templateResponse.status, 201);
    assert.equal(templatePayload.template.groups[0].items.length, 2);
    assert.equal(templatePayload.template.status, "draft");

    const taskResponse = await fetch(`${baseUrl}/api/admin/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: projectPayload.project.id,
        templateId: templatePayload.template.id,
        inspectorId: "u-inspector-001",
        plannedDate: "2026-03-29",
      }),
    });
    const taskPayload = await taskResponse.json();
    assert.equal(taskResponse.status, 201);
    assert.equal(taskPayload.task.projectName, "嘉丰花园二期");
    assert.equal(taskPayload.task.templateName, "消防专项巡查");
    assert.equal(taskPayload.task.status, "draft");
  });
});

test("admin can edit, publish and delete project, template and plan", async () => {
  await withServer(async (baseUrl) => {
    const projectCreate = await fetch(`${baseUrl}/api/admin/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "测试项目",
        code: "TEST-01",
        region: "上海",
        managerName: "周经理",
        areas: ["大堂"],
      }),
    }).then((res) => res.json());

    const projectUpdateResponse = await fetch(`${baseUrl}/api/admin/projects/${projectCreate.project.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "测试项目更新版",
        code: "TEST-01A",
        region: "杭州",
        managerName: "周经理",
        areas: ["大堂", "地库"],
      }),
    });
    const projectUpdate = await projectUpdateResponse.json();
    assert.equal(projectUpdateResponse.status, 200);
    assert.equal(projectUpdate.project.region, "杭州");

    const projectPublishResponse = await fetch(`${baseUrl}/api/admin/projects/${projectCreate.project.id}/publish`, {
      method: "POST",
    });
    const projectPublish = await projectPublishResponse.json();
    assert.equal(projectPublishResponse.status, 200);
    assert.equal(projectPublish.project.status, "active");

    const templateCreate = await fetch(`${baseUrl}/api/admin/templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "测试模板",
        version: "v1",
        groupName: "公共环境",
        items: ["地面洁净"],
      }),
    }).then((res) => res.json());

    const templateUpdateResponse = await fetch(`${baseUrl}/api/admin/templates/${templateCreate.template.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "测试模板更新版",
        version: "v2",
        groupName: "消防环境",
        items: ["灭火器压力正常", "消火栓无遮挡"],
      }),
    });
    const templateUpdate = await templateUpdateResponse.json();
    assert.equal(templateUpdateResponse.status, 200);
    assert.equal(templateUpdate.template.version, "v2");

    const templatePublishResponse = await fetch(`${baseUrl}/api/admin/templates/${templateCreate.template.id}/publish`, {
      method: "POST",
    });
    const templatePublish = await templatePublishResponse.json();
    assert.equal(templatePublishResponse.status, 200);
    assert.equal(templatePublish.template.status, "published");

    const planCreate = await fetch(`${baseUrl}/api/admin/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: projectCreate.project.id,
        templateId: templateCreate.template.id,
        inspectorId: "u-inspector-001",
        plannedDate: "2026-03-29",
      }),
    }).then((res) => res.json());

    const planUpdateResponse = await fetch(`${baseUrl}/api/admin/plans/${planCreate.task.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: projectCreate.project.id,
        templateId: templateCreate.template.id,
        inspectorId: "u-inspector-001",
        plannedDate: "2026-03-30",
      }),
    });
    const planUpdate = await planUpdateResponse.json();
    assert.equal(planUpdateResponse.status, 200);
    assert.equal(planUpdate.task.plannedDate, "2026-03-30");

    const planPublishResponse = await fetch(`${baseUrl}/api/admin/plans/${planCreate.task.id}/publish`, {
      method: "POST",
    });
    const planPublish = await planPublishResponse.json();
    assert.equal(planPublishResponse.status, 200);
    assert.equal(planPublish.task.status, "pending");

    const deletePlanResponse = await fetch(`${baseUrl}/api/admin/plans/${planCreate.task.id}`, {
      method: "DELETE",
    });
    assert.equal(deletePlanResponse.status, 200);

    const deleteTemplateResponse = await fetch(`${baseUrl}/api/admin/templates/${templateCreate.template.id}`, {
      method: "DELETE",
    });
    assert.equal(deleteTemplateResponse.status, 200);

    const deleteProjectResponse = await fetch(`${baseUrl}/api/admin/projects/${projectCreate.project.id}`, {
      method: "DELETE",
    });
    assert.equal(deleteProjectResponse.status, 200);
  });
});

test("submitting an inspection generates issues for failed items", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/mobile/inspections/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: "task-20260328-001",
        inspectorId: "u-inspector-001",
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
            title: "消防通道堆放杂物",
            description: "需要立即清理消防通道堆物。",
            deadlineHours: 4,
            attachments: [{ id: "att-100", name: "fire-passage.jpg" }],
          },
        ],
      }),
    });

    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.generatedIssueCount, 1);
    assert.equal(payload.task.status, "submitted");
    assert.equal(payload.generatedIssues[0].status, "pending_rectify");
  });
});

test("rectify and review routes update issue workflow", async () => {
  await withServer(async (baseUrl) => {
    const rectifyResponse = await fetch(`${baseUrl}/api/mobile/issues/issue-20260328-001/rectify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submitterId: "u-rectify-001",
        description: "已完成现场清理和消杀。",
        attachments: [{ id: "att-200", name: "after-clean.jpg" }],
      }),
    });
    const rectifyPayload = await rectifyResponse.json();
    assert.equal(rectifyResponse.status, 200);
    assert.equal(rectifyPayload.issue.status, "pending_review");

    const reviewResponse = await fetch(`${baseUrl}/api/mobile/issues/issue-20260328-001/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewerId: "u-qm-001",
        result: "pass",
        comment: "现场复核通过。",
      }),
    });
    const reviewPayload = await reviewResponse.json();
    assert.equal(reviewResponse.status, 200);
    assert.equal(reviewPayload.issue.status, "closed");
  });
});

test("admin publish flow feeds the mobile inspection workflow end-to-end", async () => {
  await withServer(async (baseUrl) => {
    const projectPayload = await fetch(`${baseUrl}/api/admin/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "演示项目",
        code: "DEMO-01",
        region: "上海",
        managerName: "李项目",
        areas: ["大堂", "消防通道"],
      }),
    }).then((res) => res.json());

    const templatePayload = await fetch(`${baseUrl}/api/admin/templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "演示模板",
        version: "v1",
        groupName: "公共环境",
        items: ["大堂地面洁净", "消防通道畅通"],
      }),
    }).then((res) => res.json());

    const taskPayload = await fetch(`${baseUrl}/api/admin/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: projectPayload.project.id,
        templateId: templatePayload.template.id,
        inspectorId: "u-inspector-001",
        plannedDate: "2026-03-30",
      }),
    }).then((res) => res.json());

    await fetch(`${baseUrl}/api/admin/projects/${projectPayload.project.id}/publish`, { method: "POST" });
    await fetch(`${baseUrl}/api/admin/templates/${templatePayload.template.id}/publish`, { method: "POST" });
    await fetch(`${baseUrl}/api/admin/plans/${taskPayload.task.id}/publish`, { method: "POST" });

    const mobileTasksResponse = await fetch(`${baseUrl}/api/mobile/tasks?inspectorId=u-inspector-001`);
    const mobileTasksPayload = await mobileTasksResponse.json();
    assert.equal(mobileTasksResponse.status, 200);
    assert.ok(mobileTasksPayload.tasks.some((item) => item.id === taskPayload.task.id));

    const submitResponse = await fetch(`${baseUrl}/api/mobile/inspections/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: taskPayload.task.id,
        inspectorId: "u-inspector-001",
        results: [
          { itemId: "item-lobby-clean", result: "pass", scoreDelta: 10 },
          {
            itemId: "item-fire-passage",
            result: "fail",
            scoreDelta: 0,
            issueLevel: "high",
            title: "消防通道堆放杂物",
            description: "需要立即清理。",
            deadlineHours: 4,
            attachments: [{ id: "att-demo-1", name: "demo.jpg" }],
          },
        ],
      }),
    });
    const submitPayload = await submitResponse.json();
    const generatedIssueId = submitPayload.generatedIssues[0].id;
    assert.equal(submitResponse.status, 200);
    assert.equal(submitPayload.generatedIssueCount, 1);

    const rectifyResponse = await fetch(`${baseUrl}/api/mobile/issues/${generatedIssueId}/rectify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submitterId: "u-rectify-001",
        description: "已清理完成。",
        attachments: [{ id: "att-demo-2", name: "after.jpg" }],
      }),
    });
    const rectifyPayload = await rectifyResponse.json();
    assert.equal(rectifyResponse.status, 200);
    assert.equal(rectifyPayload.issue.status, "pending_review");

    const reviewResponse = await fetch(`${baseUrl}/api/mobile/issues/${generatedIssueId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewerId: "u-qm-001",
        result: "pass",
        comment: "复查通过。",
      }),
    });
    const reviewPayload = await reviewResponse.json();
    assert.equal(reviewResponse.status, 200);
    assert.equal(reviewPayload.issue.status, "closed");
  });
});

test("admin list, detail, report and upload endpoints return structured data", async () => {
  await withServer(async (baseUrl) => {
    const taskListResponse = await fetch(`${baseUrl}/api/admin/tasks?page=1&pageSize=1&status=pending`);
    const taskListPayload = await taskListResponse.json();
    assert.equal(taskListResponse.status, 200);
    assert.equal(taskListPayload.items.length, 1);
    assert.equal(taskListPayload.total, 1);

    const taskDetailResponse = await fetch(`${baseUrl}/api/admin/tasks/task-20260328-001`);
    const taskDetailPayload = await taskDetailResponse.json();
    assert.equal(taskDetailResponse.status, 200);
    assert.equal(taskDetailPayload.task.id, "task-20260328-001");
    assert.ok(Array.isArray(taskDetailPayload.task.relatedIssues));

    const issueListResponse = await fetch(`${baseUrl}/api/admin/issues?page=1&pageSize=1&status=pending_rectify`);
    const issueListPayload = await issueListResponse.json();
    assert.equal(issueListResponse.status, 200);
    assert.equal(issueListPayload.items.length, 1);

    const issueDetailResponse = await fetch(`${baseUrl}/api/admin/issues/issue-20260328-001`);
    const issueDetailPayload = await issueDetailResponse.json();
    assert.equal(issueDetailResponse.status, 200);
    assert.equal(issueDetailPayload.issue.id, "issue-20260328-001");

    const reportResponse = await fetch(`${baseUrl}/api/admin/reports/overview`);
    const reportPayload = await reportResponse.json();
    assert.equal(reportResponse.status, 200);
    assert.ok(reportPayload.report.summary);
    assert.ok(reportPayload.report.taskByStatus.pending >= 1);

    const uploadResponse = await fetch(`${baseUrl}/api/uploads/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: "demo.png",
        dataUrl: "data:image/png;base64,ZmFrZQ==",
      }),
    });
    const uploadPayload = await uploadResponse.json();
    assert.equal(uploadResponse.status, 201);
    assert.equal(uploadPayload.attachment.name, "demo.png");
    assert.ok(uploadPayload.attachment.url.startsWith("data:image/png"));
  });
});

test("mobile detail endpoints return task template and issue attachment data", async () => {
  await withServer(async (baseUrl) => {
    const taskResponse = await fetch(`${baseUrl}/api/mobile/tasks/task-20260328-001`);
    const taskPayload = await taskResponse.json();
    assert.equal(taskResponse.status, 200);
    assert.equal(taskPayload.task.id, "task-20260328-001");
    assert.equal(taskPayload.task.template.name, "日常品质巡查");
    assert.ok(Array.isArray(taskPayload.task.template.groups));

    const issueResponse = await fetch(`${baseUrl}/api/mobile/issues/issue-20260328-001`);
    const issuePayload = await issueResponse.json();
    assert.equal(issueResponse.status, 200);
    assert.equal(issuePayload.issue.id, "issue-20260328-001");
    assert.equal(issuePayload.issue.attachments[0].name, "garbage-room.jpg");
    assert.ok(issuePayload.issue.attachments[0].url.startsWith("data:image/"));
  });
});
