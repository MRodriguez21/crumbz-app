import {
  placeWebPath,
  type PaymentMethod,
  type PlaceKind,
  type ServiceMode,
} from '@crumbz/shared';
import { cacheLife } from 'next/cache';
import { z } from 'zod';

import { supabasePublic } from '@/src/lib/supabase/public';

const uuidSchema = z.uuid();

export type PublicPlace = {
  id: string;
  slug: string;
  name: string;
  kind: PlaceKind;
  service_modes: ServiceMode[];
  address: string | null;
  whatsapp: string | null;
  instagram: string | null;
  posts_count: number;
  city: { name: string; slug: string } | null;
  area: { name: string } | null;
  tags: { tag: { name: string; slug: string } | null }[];
  service_areas: { area: { name: string } | null }[];
};

export type PublicPlaceSummary = {
  location: { lat: number; lng: number } | null;
  visits: number;
  raters: number;
  avg_rating: number | null;
  distribution: { label: string; count: number }[];
  spend: { low: number; high: number; visits: number } | null;
  payments_visits: number;
  payments: { method: PaymentMethod; visits: number }[];
  parking: { yes: number; no: number };
  dishes: { id: string; name: string; recommended: number; mentions: number }[];
  photos: { id: string; path: string; author: string }[];
  recent: {
    id: string;
    rating: number;
    mode: ServiceMode;
    spend: number | null;
    visited_on: string;
    body: string | null;
    created_at: string;
    likes_count?: number;
    author: { username: string; display_name: string; avatar_path: string | null };
    cover: string | null;
  }[];
};

export type PublicPlaceResult =
  | { status: 'found'; place: PublicPlace; summary: PublicPlaceSummary | null }
  | { status: 'redirect'; to: string }
  | { status: 'not_found' };

const PLACE_SELECT = `
  id, slug, name, kind, service_modes, address, whatsapp, instagram, posts_count,
  city:cities(name, slug),
  area:areas!places_area_id_fkey(name),
  tags:place_tags(tag:tags(name, slug)),
  service_areas:place_service_areas(area:areas(name))
`;

/** Fetches an active place and its aggregated visit summary for public web pages. */
export async function getPublicPlace(
  citySlug: string,
  placeSlug: string,
): Promise<PublicPlaceResult> {
  'use cache';
  cacheLife('minutes');

  const normalizedSlug = placeSlug.trim().toLowerCase();
  if (!normalizedSlug) return { status: 'not_found' };

  const { data: rawPlace, error } = await supabasePublic
    .from('places')
    .select(PLACE_SELECT)
    .eq('slug', normalizedSlug)
    .maybeSingle();

  if (error || !rawPlace) return { status: 'not_found' };

  const place = rawPlace as unknown as PublicPlace;
  const canonicalCity = place.city?.slug?.toLowerCase();
  if (canonicalCity && canonicalCity !== citySlug.trim().toLowerCase()) {
    return { status: 'redirect', to: placeWebPath(canonicalCity, place.slug) };
  }

  const { data: rawSummary } = await supabasePublic.rpc('place_summary', {
    p_place_id: place.id,
  });

  return {
    status: 'found',
    place,
    summary: (rawSummary ?? null) as unknown as PublicPlaceSummary | null,
  };
}

export type PublicProfile = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string | null;
  posts_count: number;
  followers_count: number;
  following_count: number;
  city: { name: string; slug: string } | null;
};

export type PublicProfileListItem = {
  id: string;
  title: string;
  is_ranked: boolean;
  tag: { name: string } | null;
  items: { id: string }[];
};

export type PublicProfileVisit = {
  id: string;
  rating: number;
  mode: ServiceMode;
  spend_per_person_usd: number | null;
  visited_on: string;
  body: string | null;
  place: { name: string; slug: string; city: { slug: string } | null } | null;
  photos: { storage_path: string; position: number }[];
};

export type PublicProfileResult = {
  profile: PublicProfile;
  lists: PublicProfileListItem[];
  visits: PublicProfileVisit[];
};

/** Fetches a user's public profile, public lists, and recent visits. */
export async function getPublicProfile(username: string): Promise<PublicProfileResult | null> {
  'use cache';
  cacheLife('minutes');

  const normalized = username.trim().replace(/^@/, '').toLowerCase();
  if (!normalized) return null;

  const { data: rawProfile, error } = await supabasePublic
    .from('profiles')
    .select(
      `
      id, username, display_name, avatar_path, bio,
      posts_count, followers_count, following_count,
      city:cities(name, slug)
    `,
    )
    .eq('username', normalized)
    .maybeSingle();

  if (error || !rawProfile) return null;

  const [listsRes, visitsRes] = await Promise.all([
    supabasePublic
      .from('lists')
      .select('id, title, is_ranked, tag:tags(name), items:list_items(id)')
      .eq('user_id', rawProfile.id)
      .eq('kind', 'places')
      .eq('is_public', true)
      .order('updated_at', { ascending: false })
      .limit(20),
    supabasePublic
      .from('posts')
      .select(
        `
        id, rating, mode, spend_per_person_usd, visited_on, body,
        place:places(name, slug, city:cities(slug)),
        photos:post_photos(storage_path, position)
      `,
      )
      .eq('user_id', rawProfile.id)
      .order('visited_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  return {
    profile: rawProfile as unknown as PublicProfile,
    lists: (listsRes.data ?? []) as unknown as PublicProfileListItem[],
    visits: (visitsRes.data ?? []) as unknown as PublicProfileVisit[],
  };
}

export type PublicListEntry = {
  id: string;
  position: string;
  note: string | null;
  place: {
    id: string;
    slug: string;
    name: string;
    kind: PlaceKind;
    service_modes: ServiceMode[];
    posts_count: number;
    rating_sum: number;
    area: { name: string } | null;
    city: { name: string; slug: string } | null;
  } | null;
};

export type PublicListDetail = {
  id: string;
  title: string;
  is_ranked: boolean;
  is_public: boolean;
  tag: { name: string } | null;
  author: {
    username: string;
    display_name: string;
    avatar_path: string | null;
  } | null;
  items: PublicListEntry[];
};

/** Fetches a public list and its ordered places. Private lists are hidden by RLS. */
export async function getPublicList(listId: string): Promise<PublicListDetail | null> {
  'use cache';
  cacheLife('minutes');

  const parsed = uuidSchema.safeParse(listId.trim());
  if (!parsed.success) return null;

  const { data, error } = await supabasePublic
    .from('lists')
    .select(
      `
      id, title, is_ranked, is_public,
      tag:tags(name),
      author:profiles!lists_user_id_fkey(username, display_name, avatar_path),
      items:list_items(
        id, position, note,
        place:places(
          id, slug, name, kind, service_modes, posts_count, rating_sum,
          area:areas!places_area_id_fkey(name),
          city:cities(name, slug)
        )
      )
    `,
    )
    .eq('id', parsed.data)
    .eq('is_public', true)
    .maybeSingle();

  if (error || !data) return null;

  const list = data as unknown as PublicListDetail;
  return {
    ...list,
    items: [...list.items].sort((a, b) =>
      a.position < b.position ? -1 : a.position > b.position ? 1 : 0,
    ),
  };
}

export type HomePlaceSummary = {
  id: string;
  slug: string;
  name: string;
  kind: PlaceKind;
  service_modes: ServiceMode[];
  posts_count: number;
  rating_sum: number;
  city: { name: string; slug: string } | null;
  area: { name: string } | null;
  tags: { tag: { name: string } | null }[];
};

/** Active places for the public landing page, most visited first. */
export async function getHomePlaces(): Promise<HomePlaceSummary[]> {
  'use cache';
  cacheLife('minutes');

  const { data, error } = await supabasePublic
    .from('places')
    .select(
      `
      id, slug, name, kind, service_modes, posts_count, rating_sum,
      city:cities(name, slug),
      area:areas!places_area_id_fkey(name),
      tags:place_tags(tag:tags(name))
    `,
    )
    .order('posts_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(12);

  if (error || !data) return [];
  return data as unknown as HomePlaceSummary[];
}
