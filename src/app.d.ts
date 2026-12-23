import type { Profile } from './lib/server/auth';
declare global {
  namespace App {
    interface Error {
      message: string;
      versione?: string;
    }
    interface Locals {
      profile: Profile | null;
    }
  }
}
