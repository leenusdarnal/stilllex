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
        DB: {
          prepare(query: string): {
            bind(...values: Array<string | number | null>): {
              all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
              run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
            };
          };
        };
        ACCESS_TEAM_DOMAIN?: string;
        ACCESS_AUD?: string;
      };
    }
  }
}

export {};
