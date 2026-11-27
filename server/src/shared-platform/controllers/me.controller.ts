import type { Request, Response } from "express";

import { getAuthenticatedUserId } from "../auth/require-auth.js";
import type { AuthService } from "../auth/service.js";

export function createMeController(service: AuthService) {
  return {
    get: async (_req: Request, res: Response) => {
      const profile = await service.getProfile(
        getAuthenticatedUserId(res),
      );

      res.json({ data: profile });
    },
  };
}
