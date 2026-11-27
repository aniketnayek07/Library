import type { Request, Response } from "express";
import {
  catalogSearchQuerySchema,
  catalogWorkParamsSchema,
  catalogWorkQuerySchema,
  type CatalogSearchResponse,
  type CatalogWorkResponse,
} from "@foxglove/shared";

import type { CatalogService } from "../services/catalog.service.js";
import { ApiError } from "../utils/api-error.js";

export function createCatalogController(service: CatalogService) {
  return {
    search: async (req: Request, res: Response) => {
      const query = catalogSearchQuerySchema.parse(req.query);
      const payload: CatalogSearchResponse = {
        data: await service.search(query),
      };
      res.json(payload);
    },

    getWork: async (req: Request, res: Response) => {
      const { key } = catalogWorkParamsSchema.parse(req.params);
      const { isbn } = catalogWorkQuerySchema.parse(req.query);
      const payload: CatalogWorkResponse = {
        data: await service.getWork(key, { isbn }),
      };
      res.json(payload);
    },

    missingWorkKey: (_req: Request, _res: Response) => {
      throw new ApiError(
        400,
        "WORK_KEY_REQUIRED",
        "An Open Library work key is required.",
      );
    },
  };
}
