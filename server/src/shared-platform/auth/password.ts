import { hash, verify, type Options } from "@node-rs/argon2";

/**
 * A valid Argon2id hash used only to keep unknown-email login timing close to
 * a real password check. No account uses this password.
 */
export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$52Ha0gAJmih498nSU9uRhQ$V4LVT6ZHzXfEnJjjBSTwhyAlQQvWElsRVaYBbY9MiOM";

export const ARGON2ID_OPTIONS: Options = {
  // Argon2id (2) is the recommended hybrid algorithm.
  algorithm: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password, ARGON2ID_OPTIONS);
  } catch {
    return false;
  }
}
