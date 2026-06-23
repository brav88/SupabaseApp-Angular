import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Session, User, AuthError } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { UserProfile, UpdateProfilePayload } from '../models/user.model';

export interface AuthState {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

/**
 * Manages all authentication state using Angular Signals.
 * Subscribes to Supabase auth state changes and exposes reactive signals
 * for the rest of the application.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);

  // --- Signals ---
  private readonly _session = signal<Session | null>(null);
  private readonly _profile = signal<UserProfile | null>(null);
  private readonly _loading = signal<boolean>(true);

  /** The active Supabase session, or null when signed out. */
  readonly session = this._session.asReadonly();

  /** Derived signal: the authenticated Supabase user object. */
  readonly user = computed(() => this._session()?.user ?? null);

  /** The `profiles` row for the current user. */
  readonly profile = this._profile.asReadonly();

  /** True while the initial session check or an auth operation is in progress. */
  readonly loading = this._loading.asReadonly();

  /** True when a user is authenticated. */
  readonly isAuthenticated = computed(() => this._session() !== null);

  constructor() {
    this.initAuthListener();
  }

  // ---------------------------------------------------------------------------
  // Initialisation
  // ---------------------------------------------------------------------------

  private initAuthListener(): void {
    // Bootstrap: load any existing session from storage.
    this.supabase.client.auth.getSession().then(({ data }) => {
      this._session.set(data.session);
      if (data.session) this.loadProfile(data.session.user.id);
      else this._loading.set(false);
    });

    // React to future auth changes (sign-in, sign-out, token refresh).
    this.supabase.client.auth.onAuthStateChange((_event, session) => {
      this._session.set(session);
      if (session) {
        this.loadProfile(session.user.id);
      } else {
        this._profile.set(null);
        this._loading.set(false);
      }
    });
  }

  private async loadProfile(userId: string): Promise<void> {
    let { data } = await this.supabase.client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    // Profile row missing: user registered before the schema/trigger existed.
    // Insert it now so FK constraints on tasks don't fail.
    if (!data) {
      const user = this._session()?.user;
      const { data: created } = await this.supabase.client
        .from('profiles')
        .insert({
          id: userId,
          email: user?.email ?? '',
          full_name: user?.user_metadata?.['full_name'] ?? null,
        })
        .select()
        .single();
      data = created;
    }

    this._profile.set(data ?? null);
    this._loading.set(false);
  }

  // ---------------------------------------------------------------------------
  // Auth Operations
  // ---------------------------------------------------------------------------

  async signUp(email: string, password: string, fullName: string): Promise<AuthError | null> {
    this._loading.set(true);
    const { error } = await this.supabase.client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    this._loading.set(false);
    return error;
  }

  async signIn(email: string, password: string): Promise<AuthError | null> {
    this._loading.set(true);
    const { error } = await this.supabase.client.auth.signInWithPassword({ email, password });
    this._loading.set(false);
    return error;
  }

  async signOut(): Promise<void> {
    await this.supabase.client.auth.signOut();
    await this.router.navigate(['/auth/login']);
  }

  async resetPassword(email: string): Promise<AuthError | null> {
    const { error } = await this.supabase.client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    return error;
  }

  // ---------------------------------------------------------------------------
  // Profile Operations
  // ---------------------------------------------------------------------------

  async updateProfile(payload: UpdateProfilePayload): Promise<string | null> {
    const userId = this.user()?.id;
    if (!userId) return null;

    const { error } = await this.supabase.client
      .from('profiles')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', userId);

    if (!error) await this.loadProfile(userId);
    return error?.message ?? null;
  }

  async updatePassword(newPassword: string): Promise<AuthError | null> {
    const { error } = await this.supabase.client.auth.updateUser({ password: newPassword });
    return error;
  }
}
