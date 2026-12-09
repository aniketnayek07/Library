// ============================================================================
// ANNOTATED: server/src/controllers/books.controller.ts
// This file handles HTTP requests for books.
// It checks input, calls a service, and sends the response.
// ============================================================================

// Import Express request/response types.
import type { Request, Response } from "express";

// Import the schemas and response types used by the book endpoints.
import {
  addBookRequestSchema,
  bookParamsSchema,
  bookProgressUpdateSchema,
  bookStatusUpdateSchema,
  type AddBookResponse,
  type BookResponse,
  type BooksResponse,
} from "@foxglove/shared";

// Import the add-book service type.
import type { BookAdditionService } from "../services/book-addition.service.js";

// Import the regular books service type.
import type { BooksService } from "../services/books.service.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Build a reusable "book not found" error.
function bookNotFound(id: string) {
  // Return a 404 error with a clear code and message.
  return new ApiError(
    404,
    "BOOK_NOT_FOUND",
    `No challenge book exists with id "${id}".`,
  );
}

// Build the books controller.
export function createBooksController(
  // The service for listing, reading, status, and progress.
  service: BooksService,

  // The service for adding books from Open Library.
  additionService: BookAdditionService,
) {
  // Return an object containing one handler per endpoint.
  return {
    // GET /api/books
    list: async (_req: Request, res: Response) => {
      // Ask the service for every book.
      const payload: BooksResponse = {
        data: await service.listBooks(),
      };

      // Send the JSON response.
      res.json(payload);
    },

    // GET /api/books/:id
    get: async (req: Request, res: Response) => {
      // Validate the URL parameter and extract the book ID.
      const { id } = bookParamsSchema.parse(req.params);

      // Ask the service for that one book.
      const book = await service.getBook(id);

      // If the book does not exist, throw a 404 error.
      if (!book) throw bookNotFound(id);

      // Wrap the book in the API response shape.
      const payload: BookResponse = { data: book };

      // Send the JSON response.
      res.json(payload);
    },

    // POST /api/books
    create: async (req: Request, res: Response) => {
      // Validate the request body.
      const input = addBookRequestSchema.parse(req.body);

      // Ask the add-book service to create the book.
      const book = await additionService.addBook(input);

      // Wrap the new book in the API response shape.
      const payload: AddBookResponse = { data: book };

      // Send 201 Created with the new book.
      res.status(201).json(payload);
    },

    // PUT /api/books/:id
    updateStatus: async (req: Request, res: Response) => {
      // Validate the URL parameter and extract the ID.
      const { id } = bookParamsSchema.parse(req.params);

      // Validate the body and extract the isRead boolean.
      const { isRead } = bookStatusUpdateSchema.parse(req.body);

      // Ask the service to update the read status.
      const book = await service.setReadStatus(id, isRead);

      // If the book does not exist, throw a 404 error.
      if (!book) throw bookNotFound(id);

      // Wrap the updated book in the API response shape.
      const payload: BookResponse = { data: book };

      // Send the JSON response.
      res.json(payload);
    },

    // PUT /api/books/:id/progress
    updateProgress: async (req: Request, res: Response) => {
      // Validate the URL parameter and extract the ID.
      const { id } = bookParamsSchema.parse(req.params);

      // Validate the body and extract the page number.
      const { page } = bookProgressUpdateSchema.parse(req.body);

      // Ask the service to save the page.
      const book = await service.updateProgress(id, page);

      // If the book does not exist, throw a 404 error.
      if (!book) throw bookNotFound(id);

      // Wrap the updated book in the API response shape.
      const payload: BookResponse = { data: book };

      // Send the JSON response.
      res.json(payload);
    },
  };
}
