const { getUserById } = require("./user.service");

const {
  getRescueRequestsForUser,
  getRescueRequestById,
} = require("./rescue-request.service");

const {
  getRescueAssignmentByRequestId,
} = require("./rescue-assignment.service");

const {
  getRescueRequestStatusHistoryByRequestId,
} = require("./rescue-request-status-history.service");

const { toClientSos, sosState } = require("./sos-contract");
const ALLOWED_QUERY_FIELDS = ["status", "state", "sort", "from", "to"];

function monitoringError(code, message, statusCode) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function isValidDocumentId(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    !value.trim().includes("/") &&
    value.trim() !== "." &&
    value.trim() !== ".." &&
    Buffer.byteLength(value.trim(), "utf8") <= 1500
  );
}

async function authorizeAdmin(actorId) {
  if (!isValidDocumentId(actorId)) {
    throw monitoringError(
      "ADMIN_SOS_AUTH_REQUIRED",
      "Authentication is required",
      401,
    );
  }

  const normalizedActorId = actorId.trim();
  const user = await getUserById(normalizedActorId);

  if (!user) {
    throw monitoringError(
      "ADMIN_SOS_USER_NOT_FOUND",
      "Authenticated user no longer exists",
      401,
    );
  }

  if (user.isActive !== true) {
    throw monitoringError(
      "ADMIN_SOS_ACCOUNT_INACTIVE",
      "Account is inactive",
      403,
    );
  }

  if (user.role !== "admin") {
    throw monitoringError(
      "ADMIN_SOS_ROLE_FORBIDDEN",
      "Only admins can monitor all SOS requests",
      403,
    );
  }

  return {
    id: normalizedActorId,
    role: "admin",
  };
}

function validateQuery(query, allowedFields) {
  if (!query || typeof query !== "object" || Array.isArray(query)) {
    throw monitoringError(
      "INVALID_ADMIN_SOS_QUERY",
      "Query parameters must be an object",
      400,
    );
  }

  const unsupportedField = Object.keys(query).find(
    (field) => !allowedFields.includes(field),
  );

  if (unsupportedField !== undefined) {
    throw monitoringError(
      "INVALID_ADMIN_SOS_QUERY",
      `Unsupported query parameter: ${unsupportedField}`,
      400,
    );
  }
}

function normalizeRequestId(requestId) {
  if (!isValidDocumentId(requestId)) {
    throw monitoringError(
      "INVALID_ADMIN_SOS_REQUEST_ID",
      "Invalid rescue request ID",
      400,
    );
  }

  return requestId.trim();
}

function toIsoString(value) {
  return value && typeof value.toDate === "function"
    ? value.toDate().toISOString()
    : null;
}

const toClientRequest = toClientSos;

function toClientAssignment(assignment) {
  if (!assignment) return null;

  return {
    id: assignment.id,
    requestId: assignment.requestId,
    rescueStaffId: assignment.rescueStaffId,
    status: assignment.status,
    note: assignment.note ?? null,
    assignedAt: toIsoString(assignment.assignedAt),
    updatedAt: toIsoString(assignment.updatedAt),
  };
}

function toClientHistory(history) {
  return {
    id: history.id,
    oldStatus: history.oldStatus ?? null,
    newStatus: history.newStatus,
    changedBy: history.changedBy,
    note: history.note ?? null,
    changedAt: toIsoString(history.changedAt),
  };
}


async function getSosSummaryStatisticsForAdmin(actorId, query = {}) {
  const admin = await authorizeAdmin(actorId);
  validateQuery(query, ALLOWED_QUERY_FIELDS);
  const requests = await getRescueRequestsForUser(admin, query);
  const summary = {
    total: requests.length, active: 0, rescued: 0, legacyOther: 0,
    byStatus: { submitted: 0, received: 0, in_progress: 0, assisted: 0, cancelled: 0 },
  };
  for (const request of requests) {
    const state = sosState(request.status);
    summary[state === "legacy_other" ? "legacyOther" : state]++;
    if (Object.hasOwn(summary.byStatus, request.status)) summary.byStatus[request.status]++;
  }
  return summary;
}


async function listSosRequestsForAdmin(actorId, query = {}) {
  const admin = await authorizeAdmin(actorId);

  validateQuery(query, ALLOWED_QUERY_FIELDS);


  const rescueRequests = await getRescueRequestsForUser(admin, query);

  return rescueRequests.map(toClientRequest);
}


async function getSosRequestDetailForAdmin(actorId, requestId, query = {}) {
  await authorizeAdmin(actorId);


  validateQuery(query, []);

  const normalizedRequestId = normalizeRequestId(requestId);

  const rescueRequest = await getRescueRequestById(normalizedRequestId);

  if (!rescueRequest) {
    throw monitoringError(
      "ADMIN_SOS_REQUEST_NOT_FOUND",
      "Rescue request not found",
      404,
    );
  }



  const [assignment, statusHistory, resident] = await Promise.all([
  getRescueAssignmentByRequestId(normalizedRequestId),
  getRescueRequestStatusHistoryByRequestId(normalizedRequestId),
  rescueRequest.source === "api" &&
  isValidDocumentId(rescueRequest.residentId)
    ? getUserById(rescueRequest.residentId)
    : Promise.resolve(null),
]);

return {
  ...toClientRequest(rescueRequest),
  contact: resident?.phone ?? null,
  assignment: toClientAssignment(assignment),
  statusHistory: statusHistory.map(toClientHistory),
};
}

module.exports = {
  listSosRequestsForAdmin,
  getSosRequestDetailForAdmin,
  getSosSummaryStatisticsForAdmin,
};
