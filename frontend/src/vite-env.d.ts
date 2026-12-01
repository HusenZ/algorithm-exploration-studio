/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute backend URL. Leave unset to use the Vite proxy. */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
