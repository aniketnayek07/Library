// ============================================================================
// ANNOTATED: server/src/config/env.ts
// This file loads and validates environment variables.
// ============================================================================

// Import dotenv, which can read a local .env file.
import dotenv from "dotenv";

// Import the function that validates the environment.
import { loadEnv } from "../schemas/env.schema.js";

// Load .env into process.env if a .env file exists.
dotenv.config();

// Validate process.env and export the typed result.
export const env = loadEnv(process.env);
