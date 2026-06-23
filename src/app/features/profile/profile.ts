import { Component, inject, signal, effect } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { SlicePipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const newPass = control.get('newPassword')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return newPass === confirm ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-profile',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    SlicePipe,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly notify = inject(NotificationService);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly hidePassword = signal(true);

  readonly profileForm = this.fb.nonNullable.group({
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    avatar_url: [''],
  });

  readonly passwordForm = this.fb.nonNullable.group(
    {
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch }
  );

  /** Sync profileForm with profile signal whenever it changes. */
  constructor() {
    effect(() => {
      const p = this.auth.profile();
      if (p) {
        this.profileForm.patchValue({
          full_name: p.full_name ?? '',
          avatar_url: p.avatar_url ?? '',
        });
      }
    });
  }

  get userInitials(): string {
    const name = this.auth.profile()?.full_name ?? this.auth.user()?.email ?? '';
    return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  }

  async onSaveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;
    this.savingProfile.set(true);

    const error = await this.auth.updateProfile(this.profileForm.getRawValue());

    if (error) this.notify.error(error);
    else this.notify.success('Profile updated successfully');

    this.savingProfile.set(false);
  }

  async onChangePassword(): Promise<void> {
    if (this.passwordForm.invalid) return;
    this.savingPassword.set(true);

    const error = await this.auth.updatePassword(this.passwordForm.getRawValue().newPassword);

    if (error) {
      this.notify.error(error.message);
    } else {
      this.notify.success('Password changed successfully');
      this.passwordForm.reset();
    }

    this.savingPassword.set(false);
  }
}
