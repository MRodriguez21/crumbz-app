import { Platform } from 'react-native';

import env from './env';

/**
 * Core MVP analytics events (CLAUDE.md §10).
 * Uses PostHog's lightweight HTTP capture endpoint so we add zero native SDK weight to the
 * mobile bundle. Silently no-ops when `EXPO_PUBLIC_POSTHOG_KEY` is unset.
 */
export type AnalyticsEvent =
  | 'place_viewed'
  | 'place_saved'
  | 'whatsapp_clicked'
  | 'instagram_clicked'
  | 'directions_clicked'
  | 'post_created'
  | 'post_viewed'
  | 'dish_recommended'
  | 'list_created'
  | 'list_shared'
  | 'user_followed'
  | 'search_performed'
  | 'ranking_viewed';

export type AnalyticsProperties = {
  place_id?: string | null;
  city_id?: number | null;
  area_id?: number | null;
  [key: string]: string | number | boolean | null | undefined;
};

const POSTHOG_CAPTURE_URL = 'https://us.i.posthog.com/capture/';

let distinctId = 'anonymous';

/** Binds subsequent analytics events to the signed-in user id (or resets on sign-out). */
export function setAnalyticsUser(userId: string | null) {
  distinctId = userId ?? 'anonymous';
}

/** Fire-and-forget event capture; never throws or blocks UI interactions. */
export function track(event: AnalyticsEvent, properties: AnalyticsProperties = {}) {
  const apiKey = env.EXPO_PUBLIC_POSTHOG_KEY;
  if (!apiKey) return;

  const cleanProps: Record<string, string | number | boolean> = {
    $lib: 'crumbz-mobile',
    platform: Platform.OS,
  };
  for (const [k, v] of Object.entries(properties)) {
    if (v !== null && v !== undefined) cleanProps[k] = v;
  }

  void fetch(POSTHOG_CAPTURE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      event,
      distinct_id: distinctId,
      properties: cleanProps,
      timestamp: new Date().toISOString(),
    }),
  }).catch(() => undefined);
}
