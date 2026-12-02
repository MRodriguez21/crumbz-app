import { formatScore, formatUsdRange } from '@crumbz/shared';

import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderOgCard } from '@/src/components/og-card';
import { getPublicPlace } from '@/src/lib/public-data';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const alt = 'Lugar en crumbz';

export default async function PlaceOgImage({
  params,
}: {
  params: Promise<{ city: string; placeSlug: string }>;
}) {
  const { city, placeSlug } = await params;
  const result = await getPublicPlace(city, placeSlug);

  if (result.status !== 'found') {
    return renderOgCard({
      eyebrow: 'Venezuela',
      title: 'Descubre dónde comer',
      subtitle: 'Reseñas reales y datos prácticos.',
    });
  }

  const { place, summary } = result;
  const tags = place.tags
    .map((t) => t.tag?.name)
    .filter((n): n is string => Boolean(n))
    .slice(0, 2);
  const subtitle = [
    tags.join(', '),
    place.area?.name,
    summary?.spend ? formatUsdRange(Number(summary.spend.low), Number(summary.spend.high)) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const hasScore = !!summary && summary.raters > 0 && summary.avg_rating != null;

  return renderOgCard({
    eyebrow: place.city?.name ?? 'Venezuela',
    title: place.name,
    subtitle: subtitle || undefined,
    score: hasScore ? `${formatScore(Number(summary.avg_rating))}/10` : undefined,
    proofLabel: hasScore
      ? summary.raters === 1
        ? 'de 1 persona real'
        : `de ${summary.raters} personas reales`
      : undefined,
  });
}
