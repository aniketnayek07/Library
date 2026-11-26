export {
  healthResponseSchema,
  type HealthResponse,
} from "./schemas/health.schema.js";

export {
  bookCategorySchema,
  bookIdSchema,
  bookSchema,
  bookResponseSchema,
  booksResponseSchema,
  bookParamsSchema,
  bookStatusUpdateSchema,
  bookProgressUpdateSchema,
  addBookCategorySchema,
  addBookRequestSchema,
  addBookResponseSchema,
  bookAlreadyExistsErrorSchema,
  BOOK_ALREADY_EXISTS_CODE,
  type Book,
  type BookCategory,
  type BookId,
  type BookResponse,
  type BooksResponse,
  type BookParams,
  type BookStatusUpdate,
  type BookProgressUpdate,
  type AddBookCategory,
  type AddBookRequest,
  type AddBookResponse,
  type BookAlreadyExistsError,
} from "./schemas/book.schema.js";

export {
  videoProgressSchema,
  videoProgressResponseSchema,
  videoProgressUpdateSchema,
  type VideoProgress,
  type VideoProgressResponse,
  type VideoProgressUpdate,
} from "./schemas/video.schema.js";

export {
  apiErrorDetailSchema,
  apiErrorBodySchema,
  apiErrorResponseSchema,
  type ApiErrorDetail,
  type ApiErrorBody,
  type ApiErrorResponse,
} from "./schemas/api.schema.js";

export {
  catalogSearchQuerySchema,
  catalogBookSchema,
  catalogPaginationSchema,
  catalogSearchDataSchema,
  catalogSearchResponseSchema,
  catalogWorkKeySchema,
  catalogWorkParamsSchema,
  catalogWorkSchema,
  catalogWorkResponseSchema,
  type CatalogSearchQuery,
  type CatalogBook,
  type CatalogPagination,
  type CatalogSearchData,
  type CatalogSearchResponse,
  type CatalogWorkId,
  type CatalogWorkParams,
  type CatalogWork,
  type CatalogWorkResponse,
} from "./schemas/catalog.schema.js";
