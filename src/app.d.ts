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
  }
}

export {};
