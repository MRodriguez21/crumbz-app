// delete-account: permanently deletes the authenticated user's account and files.
//
//   POST { confirm: true }
//     -> { deleted: true }
//
// Uses SUPABASE_SECRET_KEY on the server only (never exposed to clients):
// 1. Verifies the caller's session token via auth.getUser(token).
// 2. Deletes all user-owned Storage objects in `avatars/{userId}` and `posts/{userId}`.
// 3. Signs out active sessions and deletes the user in `auth.users` (cascading profiles,
//    posts, lists, saves, follows, likes and blocks while keeping public catalog places).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const PUBLISHABLE_KEY =
  JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_ANON_KEY')!;
const SECRET_KEY =
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const bodySchema = z.object({
  confirm: z.literal(true),
});

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

/** Recursively removes all objects under `prefix` in a Storage bucket. */
async function removeFolder(admin: SupabaseClient, bucket: string, prefix: string): Promise<void> {
  let offset = 0;
  const pageSize = 100;

  while (true) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: pageSize, offset });
    if (error || !data || data.length === 0) break;

    const files: string[] = [];
    for (const entry of data) {
      const fullPath = `${prefix}/${entry.name}`;
      // Supabase Storage marks folders with id === null.
      if (entry.id === null) {
        await removeFolder(admin, bucket, fullPath);
      } else {
        files.push(fullPath);
      }
    }

    if (files.length > 0) {
      await admin.storage.from(bucket).remove(files);
    }

    if (data.length < pageSize) break;
    // Only advance offset when folders remain (deleted files shrink the listing).
    if (files.length === 0) offset += pageSize;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);

  const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'unauthorized' }, 401);

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'confirmation_required' }, 400);

  const userId = auth.user.id;
  const admin = createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    await removeFolder(admin, 'avatars', userId);
    await removeFolder(admin, 'posts', userId);

    // Revoke existing sessions before deleting the user record.
    await admin.auth.admin.signOut(token, 'global').catch(() => undefined);

    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error('delete-account deleteUser failed:', deleteError.message);
      return json({ error: 'delete_failed' }, 500);
    }

    return json({ deleted: true }, 200);
  } catch (e) {
    console.error('delete-account error:', e instanceof Error ? e.message : e);
    return json({ error: 'delete_failed' }, 500);
  }
});
