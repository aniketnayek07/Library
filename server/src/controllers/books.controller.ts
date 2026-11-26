import type { Request, Response } from "express";
import {
  addBookRequestSchema,
  bookParamsSchema,
  bookProgressUpdateSchema,
  bookStatusUpdateSchema,
  type AddBookResponse,
  type BookResponse,
  type BooksResponse,
} from "@foxglove/shared";

import type { BookAdditionService } from "../services/book-addition.service.js";
import type { BooksService } from "../services/books.service.js";
import { ApiError } from "../utils/api-error.js";

function bookNotFound(id: string) {
  return new ApiError(
    404,
    "BOOK_NOT_FOUND",
    `No challenge book exists with id "${id}".`,
  );
}

export function createBooksController(
  service: BooksService,
  additionService: BookAdditionService,
) {
  return {
    list: async (_req: Request, res: Response) => {
      const payload: BooksResponse = { data: await service.listBooks() };
      res.json(payload);
    },

    get: async (req: Request, res: Response) => {
      const { id } = bookParamsSchema.parse(req.params);
      const book = await service.getBook(id);

      if (!book) throw bookNotFound(id);

      const payload: BookResponse = { data: book };
      res.json(payload);
    },

    create: async (req: Request, res: Response) => {
      const input = addBookRequestSchema.parse(req.body);
      const book = await additionService.addBook(input);

      const payload: AddBookResponse = { data: book };
      res.status(201).json(payload);
    },

    updateStatus: async (req: Request, res: Response) => {
      const { id } = bookParamsSchema.parse(req.params);
      const { isRead } = bookStatusUpdateSchema.parse(req.body);
      const book = await service.setReadStatus(id, isRead);

      if (!book) throw bookNotFound(id);

      const payload: BookResponse = { data: book };
      res.json(payload);
    },

    updateProgress: async (req: Request, res: Response) => {
      const { id } = bookParamsSchema.parse(req.params);
      const { page } = bookProgressUpdateSchema.parse(req.body);
      const book = await service.updateProgress(id, page);

      if (!book) throw bookNotFound(id);

      const payload: BookResponse = { data: book };
      res.json(payload);
    },
  };
}
