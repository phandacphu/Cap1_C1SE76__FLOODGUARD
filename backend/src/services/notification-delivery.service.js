const { randomUUID } = require("node:crypto");

const { FieldValue, Timestamp } = require("firebase-admin/firestore");

const { db } = require("../config/firebase");

const { NOTIFICATIONS_COLLECTION } = require("./notification.service");

const {
  sendNotificationViaTransport,
  TRANSPORT_NOT_CONFIGURED,
  TRANSPORT_TIMEOUT,
} = require("./notification-transport.service");

const {
  stageNotificationDeliveryLog,
} = require("./notification-delivery-log.service");

const MAX_DELIVERY_ATTEMPTS = 5;
const DELIVERY_LEASE_MS = 120000;
const BASE_RETRY_DELAY_MS = 60000;
const MAX_RETRY_DELAY_MS = 3600000;

function isValidNotificationId(value) {
  if (typeof value !== "string") {
    return false;
  }

  const id = value.trim();

  return (
    id.length > 0 &&
    id !== "." &&
    id !== ".." &&
    !id.includes("/") &&
    !/^__.*__$/.test(id) &&
    Buffer.byteLength(id, "utf8") <= 1500
  );
}

function getRetryDelayMs(failureCount) {
  return Math.min(
    BASE_RETRY_DELAY_MS * 2 ** (failureCount - 1),
    MAX_RETRY_DELAY_MS,
  );
}

async function deliverNotification(notificationId, provider = null) {

  if (!isValidNotificationId(notificationId)) {
    throw new Error("Invalid notification ID");
  }


  if (provider === null) {
    return {
      attempted: false,
      accepted: false,
      code: TRANSPORT_NOT_CONFIGURED,
    };
  }

  if (typeof provider !== "object" || typeof provider.send !== "function") {
    throw new Error("Invalid notification transport provider");
  }

  const notificationRef = db
    .collection(NOTIFICATIONS_COLLECTION)
    .doc(notificationId.trim());

  const leaseId = randomUUID();
  const nowMs = Date.now();


  const claim = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(notificationRef);

    if (!snapshot.exists) {
      return {
        claimed: false,
        code: "NOTIFICATION_NOT_FOUND",
      };
    }

    const data = snapshot.data();


    if (data.deliveryStatus === "sent") {
      return {
        claimed: false,
        code: "NOTIFICATION_ALREADY_SENT",
      };
    }


    if (
      data.deliveryOutcomeUnknown === true ||
      data.deliveryRequiresReconciliation === true
    ) {
      return {
        claimed: false,
        code: "NOTIFICATION_OUTCOME_UNKNOWN",
      };
    }


    if (data.deliveryStatus !== "pending" && data.deliveryStatus !== "failed") {
      return {
        claimed: false,
        code: "INVALID_DELIVERY_STATE",
      };
    }

    const failureCount =
      Number.isInteger(data.retryCount) && data.retryCount >= 0
        ? data.retryCount
        : 0;



    if (failureCount >= MAX_DELIVERY_ATTEMPTS) {
      if (data.deliveryFinalFailure !== true) {
        transaction.update(notificationRef, {
          deliveryStatus: "failed",
          deliveryFinalFailure: true,
          deliveryFinalFailureReason: "attempts_exhausted",
          deliveryFailedAt: FieldValue.serverTimestamp(),
          nextRetryAt: null,
        });
      }

      return {
        claimed: false,
        code: "NOTIFICATION_MAX_ATTEMPTS",
      };
    }

    if (
      data.deliveryFinalFailure === true ||
      data.deliveryFailureType === "permanent"
    ) {
      return {
        claimed: false,
        code: "NOTIFICATION_FINAL_FAILURE",
      };
    }


    if (data.deliveryLeaseUntil?.toMillis?.() > nowMs) {
      return {
        claimed: false,
        code: "NOTIFICATION_DELIVERY_IN_PROGRESS",
      };
    }



    if (data.deliveryLeaseId) {
      stageNotificationDeliveryLog(
        transaction,
        {
          notificationId: snapshot.id,
          eventId: data.eventId,
          status: "failed",
          retryCount: failureCount,
          providerResponseCode: "NOTIFICATION_OUTCOME_UNKNOWN",
          outcomeUnknown: true,
        },
        data.deliveryLeaseId,
      );

      transaction.update(notificationRef, {
        deliveryStatus: "failed",
        deliveryOutcomeUnknown: true,
        deliveryRequiresReconciliation: true,
        deliveryFailureType: "unknown",
        deliveryFinalFailure: false,
        deliveryFinalFailureReason: null,
        lastDeliveryCode: "NOTIFICATION_OUTCOME_UNKNOWN",
        nextRetryAt: null,
        deliveryLeaseId: null,
        deliveryLeaseUntil: null,
      });

      return {
        claimed: false,
        code: "NOTIFICATION_OUTCOME_UNKNOWN",
      };
    }


    if (data.nextRetryAt?.toMillis?.() > nowMs) {
      return {
        claimed: false,
        code: "NOTIFICATION_RETRY_NOT_DUE",
      };
    }


    transaction.update(notificationRef, {
      deliveryLeaseId: leaseId,
      deliveryLeaseUntil: Timestamp.fromMillis(nowMs + DELIVERY_LEASE_MS),
      lastAttemptAt: FieldValue.serverTimestamp(),
    });

    return {
      claimed: true,
      failureCount,
      notification: {
        id: snapshot.id,
        ...data,
      },
    };
  });


  if (!claim.claimed) {
    return {
      attempted: false,
      accepted: false,
      code: claim.code,
    };
  }


  const sendResult = await sendNotificationViaTransport(
    claim.notification,
    provider,
  );


  const savedOutcome = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(notificationRef);

    if (!snapshot.exists || snapshot.data().deliveryLeaseId !== leaseId) {
      return {
        persisted: false,
        code: "NOTIFICATION_LEASE_LOST",
      };
    }

    const changes = {
      deliveryLeaseId: null,
      deliveryLeaseUntil: null,
    };

    if (sendResult.accepted) {

      changes.deliveryStatus = "sent";
      changes.deliveryOutcomeUnknown = false;
      changes.deliveryRequiresReconciliation = false;
      changes.deliveryFailureType = null;
      changes.deliveryFinalFailure = false;
      changes.deliveryFinalFailureReason = null;
      changes.deliveryFailedAt = null;
      changes.lastDeliveryCode = "PROVIDER_ACCEPTED";
      changes.nextRetryAt = null;
    } else if (sendResult.outcomeUnknown === true) {


      changes.deliveryStatus = "failed";
      changes.deliveryOutcomeUnknown = true;
      changes.deliveryRequiresReconciliation = true;
      changes.deliveryFailureType = "unknown";
      changes.deliveryFinalFailure = false;
      changes.deliveryFinalFailureReason = null;
      changes.retryCount = claim.failureCount + 1;
      changes.nextRetryAt = null;
    } else if (sendResult.attempted) {

      const failureCount = claim.failureCount + 1;
      const permanent = sendResult.failureType === "permanent";
      const exhausted = failureCount >= MAX_DELIVERY_ATTEMPTS;
      const finalFailure = permanent || exhausted;

      changes.deliveryStatus = "failed";
      changes.deliveryOutcomeUnknown = false;
      changes.deliveryRequiresReconciliation = false;
      changes.deliveryFailureType = permanent ? "permanent" : "transient";
      changes.deliveryFinalFailure = finalFailure;
      changes.deliveryFinalFailureReason = permanent
        ? "permanent_error"
        : exhausted
          ? "attempts_exhausted"
          : null;
      changes.deliveryFailedAt = finalFailure
        ? FieldValue.serverTimestamp()
        : null;
      changes.retryCount = failureCount;

      changes.nextRetryAt = finalFailure
        ? null
        : Timestamp.fromMillis(Date.now() + getRetryDelayMs(failureCount));
    }

    if (changes.deliveryStatus) {
      const providerResponseCode = sendResult.accepted
        ? "PROVIDER_ACCEPTED"
        : (sendResult.providerResponseCode ??
          (sendResult.code === TRANSPORT_TIMEOUT
            ? "NOTIFICATION_TRANSPORT_TIMEOUT"
            : "NOTIFICATION_TRANSPORT_SEND_FAILED"));

      changes.lastDeliveryCode = providerResponseCode;

      stageNotificationDeliveryLog(
        transaction,
        {
          notificationId: snapshot.id,
          eventId: snapshot.data().eventId,
          status: changes.deliveryStatus,
          retryCount: changes.retryCount ?? claim.failureCount,
          providerResponseCode,
          outcomeUnknown: changes.deliveryOutcomeUnknown === true,
        },
        leaseId,
      );
    }

    transaction.update(notificationRef, changes);

    return {
      persisted: true,
      deliveryStatus: changes.deliveryStatus ?? snapshot.data().deliveryStatus,
      retryCount: changes.retryCount ?? snapshot.data().retryCount,
      finalFailure:
        changes.deliveryFinalFailure ??
        snapshot.data().deliveryFinalFailure ??
        false,
      requiresReconciliation:
        changes.deliveryRequiresReconciliation ??
        snapshot.data().deliveryRequiresReconciliation ??
        false,
    };
  });


  return {
    ...sendResult,
    ...savedOutcome,
  };
}

module.exports = {
  MAX_DELIVERY_ATTEMPTS,
  DELIVERY_LEASE_MS,
  getRetryDelayMs,
  deliverNotification,
};
