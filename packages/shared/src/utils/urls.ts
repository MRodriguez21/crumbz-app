import { APP_SCHEME, APP_URL } from '../config';

const trimTrailingSlash = (base: string) => base.replace(/\/+$/, '');

/** Canonical public web path for a place: `/{citySlug}/{placeSlug}`. */
export function placeWebPath(citySlug: string, placeSlug: string): string {
  return `/${encodeURIComponent(citySlug.trim().toLowerCase())}/${encodeURIComponent(placeSlug.trim())}`;
}

/** Canonical public web URL for a place (WhatsApp / Open Graph share link). */
export function placeWebUrl(citySlug: string, placeSlug: string, baseUrl = APP_URL): string {
  return `${trimTrailingSlash(baseUrl)}${placeWebPath(citySlug, placeSlug)}`;
}

/** Canonical public web path for a user profile: `/u/{username}`. */
export function profileWebPath(username: string): string {
  return `/u/${encodeURIComponent(username.trim().replace(/^@/, '').toLowerCase())}`;
}

/** Canonical public web URL for a user profile. */
export function profileWebUrl(username: string, baseUrl = APP_URL): string {
  return `${trimTrailingSlash(baseUrl)}${profileWebPath(username)}`;
}

/** Canonical public web path for a public list: `/l/{listId}`. */
export function listWebPath(listId: string): string {
  return `/l/${encodeURIComponent(listId.trim())}`;
}

/** Canonical public web URL for a public list. */
export function listWebUrl(listId: string, baseUrl = APP_URL): string {
  return `${trimTrailingSlash(baseUrl)}${listWebPath(listId)}`;
}

/** Deep link into the mobile app, e.g. `crumbz://place/arepera-chacao`. */
export function appDeepLink(path: string): string {
  return `${APP_SCHEME}://${path.replace(/^\/+/, '')}`;
}

/** Formats a stored WhatsApp number into a `wa.me` link. */
export function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`;
}

export const PRIVACY_URL = `${APP_URL}/privacidad`;
export const TERMS_URL = `${APP_URL}/terminos`;
export const DELETE_ACCOUNT_URL = `${APP_URL}/eliminar-cuenta`;
