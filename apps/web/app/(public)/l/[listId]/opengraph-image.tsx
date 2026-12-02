import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderOgCard } from '@/src/components/og-card';
import { getPublicList } from '@/src/lib/public-data';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const alt = 'Lista en crumbz';

export default async function ListOgImage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = await params;
  const list = await getPublicList(listId);

  if (!list) {
    return renderOgCard({
      eyebrow: 'Lista',
      title: 'crumbz',
      subtitle: 'Rankings y listas de comida en Venezuela.',
    });
  }

  const count = list.items.length;
  const eyebrow = [list.is_ranked ? 'Ranking' : 'Lista', list.tag?.name]
    .filter(Boolean)
    .join(' · ');
  const topNames = list.items
    .slice(0, 3)
    .map((i, idx) => (list.is_ranked ? `${idx + 1}. ${i.place?.name}` : i.place?.name))
    .filter(Boolean)
    .join(' · ');

  return renderOgCard({
    eyebrow,
    title: list.title,
    subtitle: topNames || undefined,
    metaLabel: `${count} ${count === 1 ? 'lugar' : 'lugares'}${
      list.author ? ` · por @${list.author.username}` : ''
    }`,
  });
}
