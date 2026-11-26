import { MongoMemoryServer } from "mongodb-memory-server";

let serverPromise: Promise<MongoMemoryServer> | null = null;

export async function getMongoUri() {
  if (!serverPromise) {
    serverPromise = MongoMemoryServer.create();
  }

  return (await serverPromise).getUri();
}

export async function stopMongoServer() {
  if (!serverPromise) return;

  const server = await serverPromise;
  serverPromise = null;
  await server.stop();
}
