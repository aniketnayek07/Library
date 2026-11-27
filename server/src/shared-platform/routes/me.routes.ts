import { Router } from "express";

import { createMeController } from "../controllers/me.controller.js";
import { requireAccessToken } from "../auth/require-auth.js";
import type { AuthService } from "../auth/service.js";
import type { AuthTokenService } from "../auth/tokens.js";

export function createMeRouter(
  tokens: AuthTokenService,
  authService: AuthService,
) {
  const router = Router();
  const controller = createMeController(authService);

  router.get("/", requireAccessToken(tokens), controller.get);

  return router;
}
