function transient(providerResponseCode) {
  return {
    failureType: "transient",
    retryable: true,
    outcomeUnknown: false,
    providerResponseCode,
  };
}

function permanent(providerResponseCode) {
  return {
    failureType: "permanent",
    retryable: false,
    outcomeUnknown: false,
    providerResponseCode,
  };
}

function unknown(providerResponseCode) {
  return {
    failureType: "unknown",
    retryable: false,
    outcomeUnknown: true,
    providerResponseCode,
  };
}

function classifyNotificationDeliveryError(error) {
  const source = error && typeof error === "object" ? error : {};



  if (source.code === "INVALID_DEVICE_TOKEN") {
    return permanent("PROVIDER_INVALID_TOKEN");
  }

  if (["ETIMEDOUT", "ECONNRESET", "EPIPE", "ABORT_ERR"].includes(source.code)) {
    return unknown("NOTIFICATION_OUTCOME_UNKNOWN");
  }

  const statusCode = [
    source.statusCode,
    source.status,
    source.response?.status,
  ].find((value) => Number.isInteger(value) && value >= 100 && value <= 599);

  if (statusCode === 408 || statusCode === 504) {
    return unknown("NOTIFICATION_OUTCOME_UNKNOWN");
  }

  if (statusCode === 429) {
    return transient("PROVIDER_RATE_LIMITED");
  }

  if (statusCode >= 500 && statusCode <= 599) {
    return transient("PROVIDER_SERVER_ERROR");
  }

  if (statusCode >= 400 && statusCode <= 499) {
    return permanent("PROVIDER_REJECTED");
  }




  return transient("NOTIFICATION_TRANSPORT_SEND_FAILED");
}

module.exports = {
  classifyNotificationDeliveryError,
};
