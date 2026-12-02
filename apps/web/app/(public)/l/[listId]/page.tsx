import {
  APP_NAME,
  appDeepLink,
  formatScore,
  listWebUrl,
  placeWebPath,
  profileWebPath,
} from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PublicShell } from '@/src/components/public-shell';
import { getPublicList } from '@/src/lib/public-data';

type Props = {
  params: Promise<{ listId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { listId } = await params;
  const list = await getPublicList(listId);

  if (!list) {
    return { title: 'Lista no encontrada', robots: { index: false, follow: false } };
  }

  const count = list.items.length;
  const kindLabel = list.is_ranked ? 'Ranking' : 'Lista';
  const authorBit = list.author ? ` de @${list.author.username}` : '';
  const description = `${kindLabel}${authorBit} con ${count} ${
    count === 1 ? 'lugar' : 'lugares'
  }${list.tag?.name ? ` de ${list.tag.name}` : ''} en ${APP_NAME}.`;
  const canonicalUrl = listWebUrl(list.id);

  return {
    title: list.title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${list.title} · ${APP_NAME}`,
      description,
      url: canonicalUrl,
      siteName: APP_NAME,
      locale: 'es_VE',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${list.title} · ${APP_NAME}`,
      description,
    },
  };
}

async function ListContent({ params }: Props) {
  const { listId } = await params;
  const list = await getPublicList(listId);

  if (!list) notFound();

  const count = list.items.length;
  const meta = [
    list.is_ranked ? 'Ranking' : 'Lista',
    list.tag?.name,
    `${count} ${count === 1 ? 'lugar' : 'lugares'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PublicShell deepLink={appDeepLink(`lists/${list.id}`)}>
      <article className="flex flex-col gap-8">
        <section className="flex flex-col gap-2">
          <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
            {list.title}
          </h1>
          <p className="text-sm tabular-nums text-text-muted">{meta}</p>
          {list.author ? (
            <p className="text-sm text-text-muted">
              Por{' '}
              <Link
                href={profileWebPath(list.author.username)}
                className="font-extrabold text-text hover:underline"
              >
                {list.author.display_name} (@{list.author.username})
              </Link>
            </p>
          ) : null}
        </section>

        {list.items.length === 0 ? (
          <p className="border-t border-line pt-6 text-sm text-text-muted">
            Esta lista todavía no tiene lugares.
          </p>
        ) : (
          <ol className="divide-y divide-line border-y border-line">
            {list.items.map((item, idx) => {
              const place = item.place;
              const href =
                place?.slug && place.city?.slug
                  ? placeWebPath(place.city.slug, place.slug)
                  : null;
              const deliveryOnly = place && !place.service_modes.includes('dine_in');
              const placeInfo = place
                ? [
                    deliveryOnly ? 'Solo delivery / pick-up' : null,
                    place.area?.name,
                    place.city?.name,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : null;
              const avg =
                place && place.posts_count > 0 ? place.rating_sum / place.posts_count : null;

              return (
                <li key={item.id} className="flex items-start gap-4 py-4">
                  {list.is_ranked ? (
                    <span className="w-8 shrink-0 pt-0.5 text-lg font-extrabold tabular-nums text-text">
                      #{idx + 1}
                    </span>
                  ) : null}
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3">
                      {href ? (
                        <Link
                          href={href}
                          className="text-base font-extrabold text-text hover:underline"
                        >
                          {place?.name}
                        </Link>
                      ) : (
                        <span className="text-base font-extrabold text-text">
                          {place?.name ?? 'Lugar no disponible'}
                        </span>
                      )}
                      {avg != null ? (
                        <span className="text-sm font-extrabold tabular-nums text-text">
                          {formatScore(avg)}
                        </span>
                      ) : null}
                    </div>
                    {placeInfo ? <p className="text-xs text-text-muted">{placeInfo}</p> : null}
                    {item.note ? (
                      <p className="mt-1 text-sm leading-5 text-text">{item.note}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </article>
    </PublicShell>
  );
}

function ListSkeleton() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-4">
        <div className="h-9 w-2/3 rounded-md bg-surface" />
        <div className="h-5 w-1/3 rounded-md bg-surface" />
        <div className="mt-4 h-24 rounded-xl bg-surface" />
      </div>
    </PublicShell>
  );
}

export default function ListPage(props: Props) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ListContent params={props.params} />
    </Suspense>
  );
}
