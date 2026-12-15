import type { Profile } from './lib/server/auth';
declare global {
  namespace App {
    interface Locals {
      profile: Profile | null;
    }
  }
}
