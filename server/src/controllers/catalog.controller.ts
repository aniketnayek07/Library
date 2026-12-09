// ============================================================================
// ANNOTATED: server/src/controllers/catalog.controller.ts
// This file handles catalogue search and work-detail requests.
// ============================================================================

// Import Express request/response types.
import type { Request, Response } from "express";

// Import the catalogue schemas and response types.
import {
  catalogSearchQuerySchema,
  catalogWorkParamsSchema,
  catalogWorkQuerySchema,
  type CatalogSearchResponse,
  type CatalogWorkResponse,
} from "@foxglove/shared";

// Import the catalogue service type.
import type { CatalogService } from "../services/catalog.service.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Build the catalogue controller.
export function createCatalogController(service: CatalogService) {
  // Return one handler per endpoint.
  return {
    // GET /api/catalog/search
    search: async (req: Request, res: Response) => {
      // Validate the query string: q, page, and limit.
      const query = catalogSearchQuerySchema.parse(req.query);

      // Build the response from the service result.
      const payload: CatalogSearchResponse = {
        data: await service.search(query),
      };

      // Send the JSON response.
      res.json(payload);
    },

    // GET /api/catalog/book/:key
    getWork: async (req: Request, res: Response) => {
      // Validate the work key from the URL.
      const { key } = catalogWorkParamsSchema.parse(req.params);

      // Validate the optional ISBN query parameter.
      const { isbn } = catalogWorkQuerySchema.parse(req.query);

      // Fetch the work and pass the ISBN hint to the service.
      const payload: CatalogWorkResponse = {
        data: await service.getWork(key, { isbn }),
      };

      // Send the JSON response.
      res.json(payload);
    },

    // GET /api/catalog/book (without a key)
    missingWorkKey: (_req: Request, _res: Response) => {
      // Throw a clear error instead of a vague 404.
      throw new ApiError(
        400,
        "WORK_KEY_REQUIRED",
        "An Open Library work key is required.",
      );
    },
  };
}
