import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderOgCard } from '@/src/components/og-card';
import { getPublicProfile } from '@/src/lib/public-data';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const alt = 'Perfil en crumbz';

export default async function ProfileOgImage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const data = await getPublicProfile(username);

  if (!data) {
    return renderOgCard({
      eyebrow: 'Perfil',
      title: 'crumbz',
      subtitle: 'Reseñas y listas de comida en Venezuela.',
    });
  }

  const { profile, lists } = data;
  const eyebrow = profile.city?.name ? `@${profile.username} · ${profile.city.name}` : `@${profile.username}`;
  const proofParts = [
    profile.posts_count === 1 ? '1 visita publicada' : `${profile.posts_count} visitas publicadas`,
    lists.length > 0 ? (lists.length === 1 ? '1 lista pública' : `${lists.length} listas públicas`) : null,
  ].filter(Boolean);

  return renderOgCard({
    eyebrow,
    title: profile.display_name,
    subtitle: profile.bio ?? undefined,
    metaLabel: proofParts.join(' · '),
  });
}
