/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The address of the relay for live sync, or nothing. */
  readonly VITE_RELAY: string;
}
