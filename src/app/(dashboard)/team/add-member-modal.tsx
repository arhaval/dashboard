'use client';

/**
 * Add Member Modal
 * Admin-only form to create new team members
 */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { tr } from '@/lib/i18n';
import { ROLE_OPTIONS } from '@/constants/permissions';
import { createTeamMember } from './actions';
import type { UserRole } from '@/types';
import { Dialog } from '@/components/ui/dialog';

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
}


export function AddMemberModal({ isOpen, onClose }: AddMemberModalProps) {
  const [isPending, startTransition] = useActionTransition();
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    role: 'PUBLISHER' as UserRole,
  });

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createTeamMember(formData).catch(() => ({ success: false, error: 'Bağlantı kurulamadı, tekrar dene' }));

      if (!result.success) {
        setError(result.error || tr.messages.error.failedToCreate);
        return;
      }

      // Reset form and close modal
      setFormData({
        email: '',
        password: '',
        full_name: '',
        role: 'PUBLISHER',
      });
      onClose();
    });
  };

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open onClose={onClose} title={tr.team.addMember}>
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.team.fullName}
            </label>
            <Input
              type="text"
              autoComplete="off"
              autoCapitalize="words"
              value={formData.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              placeholder="Ahmet Yılmaz"
              required
              disabled={isPending}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.team.email}
            </label>
            <Input
              type="email"
              autoComplete="off"
              autoCapitalize="none"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="ahmet@arhaval.com"
              required
              disabled={isPending}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.team.password}
            </label>
            <Input
              type="password"
              autoComplete="new-password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder={tr.team.minChars}
              required
              minLength={8}
              disabled={isPending}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.team.role}
            </label>
            <Select
              value={formData.role}
              onChange={(e) => handleChange('role', e.target.value)}
              disabled={isPending}
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>

          {/* Düğmenin hemen üstünde: telefonda üstte kalınca görünmüyordu. */}
          {error && (
            <p role="alert" className="rounded-[var(--radius-sm)] bg-[var(--color-error-muted)] p-3 text-sm text-[var(--color-error)]">{error}</p>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isPending}
            >
              {tr.actions.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tr.team.creating : tr.team.addMember}
            </Button>
          </div>
        </form>
    </Dialog>
  );
}
