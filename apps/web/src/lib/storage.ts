import env from './env';

const storageBase = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/public`;

/** Thumbnails live next to the photo: `{id}.webp` → `{id}_thumb.webp`. */
export function thumbPath(path: string): string {
  return path.replace(/\.(webp|jpg)$/, '_thumb.$1');
}

/** Direct Supabase Storage URL for a visit photo (avoids Vercel image optimization charges). */
export function postPhotoUrl(path: string, thumb = false): string {
  const target = thumb ? thumbPath(path) : path;
  return `${storageBase}/posts/${target}`;
}

/** Direct Supabase Storage URL for a user avatar. */
export function avatarPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${storageBase}/avatars/${path}`;
}
