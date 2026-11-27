import { Router } from "express";

import { createAuthController } from "../controllers/auth.controller.js";
import { assertCookieAuthRequest } from "../auth/request-security.js";
import type { AuthService } from "../auth/service.js";
import type { AuthConfig } from "../auth/types.js";

export function createAuthRouter(
  service: AuthService,
  config: AuthConfig,
) {
  const router = Router();
  const controller = createAuthController(service, config);

  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.post(
    "/refresh",
    (req, _res, next) => {
      try {
        assertCookieAuthRequest(req, config);
        next();
      } catch (error) {
        next(error);
      }
    },
    controller.refresh,
  );
  router.post(
    "/logout",
    (req, _res, next) => {
      try {
        assertCookieAuthRequest(req, config);
        next();
      } catch (error) {
        next(error);
      }
    },
    controller.logout,
  );

  return router;
}
