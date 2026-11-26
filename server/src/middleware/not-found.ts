import type { RequestHandler } from "express";

import type { ApiErrorResponse } from "@foxglove/shared";

export const notFound: RequestHandler = (req, res) => {
  const payload: ApiErrorResponse = {
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} was not found.`,
    },
  };

  res.status(404).json(payload);
};
