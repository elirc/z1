import {
  canManageDelegations,
  canManageWorkflowRules,
  canViewAuditLog,
} from "@/lib/auth/policy";
import { readDatabase, updateDatabase } from "@/lib/data/store";
import { RequestTypeKey, User, UserRole, WorkflowRule } from "@/lib/domain/types";
import { appendAuditEvent } from "@/lib/services/activity-service";
import { createId } from "@/lib/utils/ids";

const REQUEST_TYPES: readonly RequestTypeKey[] = [
  "SOFTWARE_ACCESS", "PURCHASE", "ONBOARDING", "POLICY_EXCEPTION",
];
const USER_ROLES: readonly UserRole[] = [
  "EMPLOYEE", "MANAGER", "FINANCE", "IT", "COMPLIANCE", "ADMIN", "SUPPORT",
];
const ASSIGNEE_SOURCES = ["REQUESTER_MANAGER", "ROLE_POOL"] as const;

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateWorkflowCandidate(input: WorkflowRule): void {
  if (!REQUEST_TYPES.includes(input.requestType)) throw new Error("Workflow request type is invalid.");
  const slaHours = input.slaHours;
  if (typeof slaHours !== "number" || !Number.isFinite(slaHours) || slaHours <= 0) {
    throw new Error("Workflow SLA must be a finite positive number.");
  }
  const dueAtMilliseconds = Date.now() + slaHours * 60 * 60 * 1000;
  if (!Number.isFinite(dueAtMilliseconds) || Number.isNaN(new Date(dueAtMilliseconds).getTime())) {
    throw new Error("Workflow SLA produces an invalid due date.");
  }
  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    throw new Error("Workflow must contain at least one approval step.");
  }
  const ids = new Set<string>();
  for (const step of input.steps) {
    if (!step || typeof step.id !== "string" || !step.id.trim() || ids.has(step.id)) {
      throw new Error("Workflow step ids must be non-empty and unique.");
    }
    ids.add(step.id);
    if (!USER_ROLES.includes(step.role)) throw new Error(`Invalid workflow step role: ${String(step.role)}.`);
    if (!ASSIGNEE_SOURCES.includes(step.assigneeSource)) {
      throw new Error(`Invalid workflow assignee source: ${String(step.assigneeSource)}.`);
    }
    if (typeof step.name !== "string" || !step.name.trim()) {
      throw new Error("Workflow step names are required.");
    }
  }
}

export async function getWorkflowRules(user: User) {
  if (!canManageWorkflowRules(user)) {
    throw new Error("You do not have access to workflow configuration.");
  }

  const db = await readDatabase();
  return db.workflowRules.sort((left, right) => left.requestType.localeCompare(right.requestType));
}

export async function updateWorkflowRule(user: User, input: WorkflowRule): Promise<void> {
  if (!canManageWorkflowRules(user)) {
    throw new Error("You do not have access to workflow configuration.");
  }
  validateWorkflowCandidate(input);

  await updateDatabase(async (db) => {
    const existingRule = db.workflowRules.find((rule) => rule.id === input.id);

    if (!existingRule) {
      throw new Error("Workflow rule not found.");
    }

    existingRule.name = input.name;
    existingRule.description = input.description;
    existingRule.active = input.active;
    existingRule.slaHours = Number(input.slaHours);
    existingRule.steps = input.steps;
    existingRule.version += 1;
    existingRule.updatedAt = new Date().toISOString();

    appendAuditEvent(db, {
      entityType: "WORKFLOW_RULE",
      entityId: existingRule.id,
      action: "WORKFLOW_RULE_UPDATED",
      actorId: user.id,
      metadata: { requestType: existingRule.requestType, version: String(existingRule.version) },
    });
  });
}

export async function getDelegationData(user: User) {
  if (!canManageDelegations(user)) {
    throw new Error("You do not have access to delegations.");
  }

  const db = await readDatabase();
  return {
    users: db.users,
    delegations: db.delegations.sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  };
}

export async function createDelegation(
  user: User,
  input: {
    delegatorId: string;
    delegateId: string;
    startDate: string;
    endDate: string;
    reason: string;
  },
): Promise<void> {
  if (!canManageDelegations(user)) {
    throw new Error("You do not have access to delegations.");
  }

  if (input.delegatorId === input.delegateId) {
    throw new Error("Delegator and delegate must be different users.");
  }
  if (!isIsoDate(input.startDate) || !isIsoDate(input.endDate) || input.startDate > input.endDate) {
    throw new Error("Delegation dates must be valid ISO dates with start before end.");
  }
  if (!input.reason.trim()) {
    throw new Error("Delegation reason is required.");
  }

  await updateDatabase(async (db) => {
    const delegator = db.users.find((candidate) => candidate.id === input.delegatorId);
    const delegate = db.users.find((candidate) => candidate.id === input.delegateId);
    if (!delegator || !delegate) {
      throw new Error("Delegator and delegate must be existing users.");
    }
    const overlaps = db.delegations.some(
      (delegation) =>
        delegation.active &&
        delegation.delegatorId === input.delegatorId &&
        input.startDate <= delegation.endDate &&
        delegation.startDate <= input.endDate,
    );
    if (overlaps) {
      throw new Error("An active delegation already overlaps this interval for the delegator.");
    }

    db.delegations.unshift({
      id: createId("delegation"),
      delegatorId: input.delegatorId,
      delegateId: input.delegateId,
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason,
      active: true,
      createdById: user.id,
      createdAt: new Date().toISOString(),
    });

    appendAuditEvent(db, {
      entityType: "DELEGATION",
      entityId: input.delegatorId,
      action: "DELEGATION_CREATED",
      actorId: user.id,
      metadata: { delegateId: input.delegateId },
    });
  });
}

export async function getAuditData(user: User) {
  if (!canViewAuditLog(user)) {
    throw new Error("You do not have access to audit history.");
  }

  const db = await readDatabase();
  return {
    events: db.auditEvents.slice(0, 100),
    users: db.users,
  };
}
