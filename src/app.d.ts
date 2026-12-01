declare global {
  namespace App {
    interface Platform {
      env: {
        DB: D1Database;
        DOCUMENTS: R2Bucket;
        ASSETS: Fetcher;
      };
      context: {
        waitUntil(promise: Promise<unknown>): void;
        passThroughOnException(): void;
      };
      caches: CacheStorage;
    }

    interface Locals {
      user: {
        id: string;
        email: string;
        displayName: string | null;
        role: 'owner' | 'administrator' | 'editor' | 'reader';
      } | null;
    }
  }
}

export {};
