interface D1PreparedStatement {
  bind(...values: Array<string | number | null>): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

declare global {
  namespace App {
    interface Locals {
      user: {
        id: string;
        email: string;
        displayName: string | null;
        role: 'owner' | 'administrator' | 'editor' | 'reader';
      } | null;
    }

    interface Platform {
      env: {
        DB: D1Database;
        ACCESS_TEAM_DOMAIN?: string;
        ACCESS_AUD?: string;
      };
    }
  }
}

export {};
