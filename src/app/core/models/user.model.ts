/** Mirrors the `profiles` table in Supabase. */
export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

/** Payload for updating a user's profile. */
export interface UpdateProfilePayload {
  full_name?: string;
  avatar_url?: string;
}
