'use client';

/**
 * Kimlik düzenleyici — avatar + görünen ad.
 *
 * Ayrı bir bileşen, çünkü düzenleme modalı zaten 350 satırı aşmıştı ve bu iki
 * alan geri kalanından farklı çalışıyor: avatar seçilir seçilmez kaydedilir
 * (dosya seçtikten sonra ayrıca "kaydet"e basmak kimsenin beklediği bir şey
 * değil), ad ise açıkça kaydedilir.
 *
 * Dosya sunucuya uğramaz: imzalı adresle doğrudan depolamaya gider. Tarayıcı
 * görseli önce 256px kareye indiriyor — telefondan gelen 5 MB'lık bir fotoğrafı
 * avatar diye saklamanın anlamı yok, hiçbir yerde 80px'ten büyük görünmüyor.
 *
 * Başka bir üyeye geçildiğinde alanların sıfırlanması için çağıran taraf
 * `key={user.id}` veriyor. Aynı işi useEffect + setState ile yapmak bu projede
 * lint hatası (react-hooks/set-state-in-effect) ve React'in de önerdiği yol
 * zaten durumu anahtarla tazelemek.
 */

import { useRef, useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { ImageUp, Loader2, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar } from '@/components/ui/avatar';
import {
  createAvatarUploadTicket,
  removeTeamMemberAvatar,
  saveTeamMemberAvatar,
  updateTeamMember,
} from './actions';
import type { User } from '@/types';

/** Avatarın saklanacağı kenar uzunluğu. Hiçbir ekranda bundan büyük gösterilmiyor. */
const AVATAR_PX = 256;

/** Küçültmeden ÖNCE kabul edilen en büyük dosya — tarayıcıyı kilitlememek için. */
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Görseli ortadan kare kesip küçültür.
 *
 * `toBlob` desteklemediği türde sessizce PNG üretebiliyor, bu yüzden dönen
 * blob'un türüne bakılıyor — istediğimizi varsaymak, kovanın MIME filtresine
 * takılan bir yüklemeye yol açardı.
 */
async function toSquareImage(file: File): Promise<{ blob: Blob; type: string }> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_PX;
  canvas.height = AVATAR_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Görsel işlenemedi');
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, AVATAR_PX, AVATAR_PX);
  bitmap.close();

  for (const type of ['image/webp', 'image/jpeg'] as const) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, 0.9)
    );
    if (blob && ACCEPTED.includes(blob.type)) return { blob, type: blob.type };
  }
  throw new Error('Görsel dönüştürülemedi');
}

export function IdentityEditor({ user }: { user: User }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user.full_name);
  const [nameSaved, setNameSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [namePending, startName] = useActionTransition();
  const [avatarPending, startAvatar] = useActionTransition();

  const nameChanged = name.trim() !== user.full_name && name.trim().length > 0;

  function clearInput() {
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!file.type.startsWith('image/')) {
      setError('Yalnızca görsel dosyası seçilebilir');
      clearInput();
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError('Dosya çok büyük (en fazla 15 MB)');
      clearInput();
      return;
    }

    startAvatar(async () => {
      try {
        // 1) tarayıcıda kareye indir
        const { blob, type } = await toSquareImage(file);

        // 2) yükleme bileti al (yalnızca admin alabilir)
        const ticket = await createAvatarUploadTicket(user.id, type);
        if (!ticket.success || !ticket.path || !ticket.token) {
          setError(ticket.error ?? 'Yükleme adresi alınamadı');
          return;
        }

        // 3) dosyayı doğrudan depolamaya gönder
        const supabase = createClient();
        const { error: upErr } = await supabase.storage
          .from('avatars')
          .uploadToSignedUrl(ticket.path, ticket.token, blob, { contentType: type });
        if (upErr) {
          setError(upErr.message);
          return;
        }

        // 4) kaydet — adresi sunucu türetir
        const saved = await saveTeamMemberAvatar(user.id, ticket.path);
        if (!saved.success) {
          setError(saved.error ?? 'Avatar kaydedilemedi');
          return;
        }
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Görsel yüklenemedi');
      } finally {
        clearInput();
      }
    });
  }

  function handleRemove() {
    setError(null);
    startAvatar(async () => {
      const result = await removeTeamMemberAvatar(user.id);
      if (!result.success) {
        setError(result.error ?? 'Avatar kaldırılamadı');
        return;
      }
      router.refresh();
    });
  }

  function handleSaveName() {
    setError(null);
    setNameSaved(false);
    startName(async () => {
      const result = await updateTeamMember(user.id, { full_name: name.trim() });
      if (!result.success) {
        setError(result.error ?? 'İsim kaydedilemedi');
        return;
      }
      setNameSaved(true);
      router.refresh();
    });
  }

  const busy = avatarPending || namePending;

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-[var(--color-text-primary)]">
        <ImageUp className="h-4 w-4" />
        Profil
      </h3>

      {error && (
        <p className="mb-3 rounded-[var(--radius-sm)] bg-[var(--color-error-muted)] p-2 text-xs text-[var(--color-error)]">
          {error}
        </p>
      )}

      <div className="flex items-start gap-4">
        <div className="relative">
          <Avatar src={user.avatar_url} name={user.full_name} size="xl" />
          {avatarPending && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[var(--color-bg-secondary)]/80">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--color-accent)]" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED.join(',')}
              onChange={handleFile}
              disabled={busy}
              className="hidden"
              id={`avatar-input-${user.id}`}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {user.avatar_url ? 'Değiştir' : 'Görsel yükle'}
            </Button>
            {user.avatar_url && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={handleRemove}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Kaldır
              </Button>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            JPG, PNG veya WebP. {AVATAR_PX}px kareye küçültülerek saklanır.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <Label htmlFor={`display-name-${user.id}`}>Görünen ad</Label>
        <div className="mt-1 flex gap-2">
          <Input
            id={`display-name-${user.id}`}
            value={name}
            onChange={(e) => { setName(e.target.value); setNameSaved(false); }}
            disabled={busy}
            placeholder="Ekipte görünecek ad"
          />
          <Button
            type="button"
            size="sm"
            disabled={busy || !nameChanged}
            onClick={handleSaveName}
          >
            {namePending ? 'Kaydediliyor' : 'Kaydet'}
          </Button>
        </div>
        {nameSaved && (
          <p className="mt-1 text-xs text-[var(--color-success)]">Görünen ad güncellendi.</p>
        )}
      </div>
    </div>
  );
}
