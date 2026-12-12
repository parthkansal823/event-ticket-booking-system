/// <reference types="vite/client" />

// Without this, Vite types every env key as any, so a misspelt name would still compile.
interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}

// Our variables, so a misspelt name is a type error instead of a silent undefined.
interface ImportMetaEnv {
  // Optional: the client must cope with it missing.
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
