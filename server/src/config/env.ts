import dotenv from "dotenv";

import { loadEnv } from "../schemas/env.schema.js";

dotenv.config();

export const env = loadEnv(process.env);
