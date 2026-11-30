"use strict";

const express = require("express");
const { authenticateToken } = require("../middleware/auth.middleware");
const { authorizeRoles } = require("../middleware/rbac.middleware");

const KNOWN_ERRORS = new Set([
  "AUTH_REQUIRED",
  "ACCOUNT_INACTIVE",
  "ROLE_FORBIDDEN",
  "INVALID_REFRESH_SETTINGS",
  "REFRESH_REVISION_CONFLICT",
  "REFRESH_SETTINGS_INVALID",
]);

function sendFailure(res, error) {
  const known = KNOWN_ERRORS.has(error?.code);
  return res.status(known ? error.statusCode : 503).json({
    success: false,
    code: known ? error.code : "REFRESH_SETTINGS_UNAVAILABLE",
    message: known ? error.message : "Refresh settings are unavailable",
  });
}

function createDataRefreshSettingsRouter({ service }) {
  const router = express.Router();

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  // This endpoint exposes only mode, interval and revision.
  router.get("/", async (req, res) => {
    try {
      const refreshSettings = await service.read();
      return res.json({
        success: true,
        data: { refreshSettings },
      });
    } catch (error) {
      return sendFailure(res, error);
    }
  });

  router.patch(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
      try {
        const refreshSettings = await service.update(req.user.id, req.body);
        return res.json({
          success: true,
          data: { refreshSettings },
        });
      } catch (error) {
        return sendFailure(res, error);
      }
    },
  );

  return router;
}

module.exports = { createDataRefreshSettingsRouter };