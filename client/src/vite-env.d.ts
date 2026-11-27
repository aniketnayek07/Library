/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHARED_PLATFORM?: string;
  readonly VITE_SHARED_API_BASE_URL?: string;
  readonly VITE_SHARED_API_PROXY_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
