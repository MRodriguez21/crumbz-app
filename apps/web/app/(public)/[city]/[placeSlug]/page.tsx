import {
  APP_NAME,
  PAYMENT_METHOD_LABELS,
  SERVICE_MODE_LABELS,
  SERVICE_MODES,
  appDeepLink,
  formatDate,
  formatScore,
  formatUsd,
  formatUsdRange,
  placeWebUrl,
  profileWebPath,
  whatsappLink,
} from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';

import { PublicShell } from '@/src/components/public-shell';
import {
  getPublicPlace,
  type PublicPlace,
  type PublicPlaceSummary,
} from '@/src/lib/public-data';
import { postPhotoUrl } from '@/src/lib/storage';

type Props = {
  params: Promise<{ city: string; placeSlug: string }>;
};

const PAYMENTS_SHOWN = 3;

function placeMetaLine(place: PublicPlace): string {
  const tags = place.tags
    .map((t) => t.tag?.name)
    .filter((n): n is string => Boolean(n))
    .slice(0, 2);
  const deliveryOnly = !place.service_modes.includes('dine_in');
  return [
    tags.join(', '),
    deliveryOnly ? 'Solo delivery / pick-up' : null,
    place.area?.name,
    place.city?.name,
  ]
    .filter(Boolean)
    .join(' · ');
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city, placeSlug } = await params;
  const result = await getPublicPlace(city, placeSlug);

  if (result.status !== 'found') {
    return { title: 'Lugar no encontrado', robots: { index: false, follow: false } };
  }

  const { place, summary } = result;
  const cityName = place.city?.name ?? 'Venezuela';
  const hasScore = !!summary && summary.raters > 0 && summary.avg_rating != null;
  const scoreBit = hasScore
    ? `${formatScore(Number(summary.avg_rating))}/10 de ${summary.raters} ${
        summary.raters === 1 ? 'persona real' : 'personas reales'
      }`
    : 'Sin visitas todavía';
  const spendBit = summary?.spend
    ? ` · Gasto: ${formatUsdRange(Number(summary.spend.low), Number(summary.spend.high))}`
    : '';
  const areaBit = place.area?.name ? ` en ${place.area.name}, ${cityName}` : ` en ${cityName}`;
  const description = `${place.name}${areaBit}: ${scoreBit}${spendBit}. Reseñas, platos recomendados y datos prácticos en ${APP_NAME}.`;
  const canonicalUrl = placeWebUrl(place.city?.slug ?? city, place.slug);

  return {
    title: `${place.name} · ${cityName}`,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${place.name} · ${APP_NAME}`,
      description,
      url: canonicalUrl,
      siteName: APP_NAME,
      locale: 'es_VE',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${place.name} · ${APP_NAME}`,
      description,
    },
  };
}

type FactRow = {
  id: string;
  claim: string;
  detail?: string;
  proof?: string;
  stated?: string;
};

function buildFacts(place: PublicPlace, summary: PublicPlaceSummary | null): FactRow[] {
  const modes = SERVICE_MODES.filter((m) => place.service_modes.includes(m));
  const zones = place.service_areas
    .map((s) => s.area?.name)
    .filter((n): n is string => Boolean(n));

  const rows: FactRow[] = [
    {
      id: 'modes',
      claim: modes.map((m) => SERVICE_MODE_LABELS[m]).join(' · '),
      stated: 'declarado',
    },
  ];

  if (zones.length > 0) {
    rows.push({
      id: 'delivery',
      claim: zones.length === 1 ? 'Delivery a 1 zona' : `Delivery a ${zones.length} zonas`,
      detail: zones.join(', '),
      stated: 'declarado',
    });
  }

  const spend = summary?.spend;
  rows.push(
    spend
      ? {
          id: 'spend',
          claim: formatUsdRange(Number(spend.low), Number(spend.high)),
          detail: 'por persona',
          proof: spend.visits === 1 ? 'en 1 visita' : `promedio de ${spend.visits} visitas`,
        }
      : { id: 'spend', claim: 'Gasto por persona', stated: 'sin datos aún' },
  );

  const payments = summary?.payments ?? [];
  if (payments.length > 0) {
    const names = payments.slice(0, PAYMENTS_SHOWN).map((p) => PAYMENT_METHOD_LABELS[p.method]);
    const rest = payments.length - PAYMENTS_SHOWN;
    const count = summary?.payments_visits ?? 0;
    rows.push({
      id: 'payments',
      claim: names.join(', ') + (rest > 0 ? ` y ${rest} más` : ''),
      detail: 'cómo pagaron',
      proof: count === 1 ? 'reportado en 1 visita' : `reportado en ${count} visitas`,
    });
  } else {
    rows.push({ id: 'payments', claim: 'Métodos de pago', stated: 'sin datos aún' });
  }

  if (place.service_modes.includes('dine_in')) {
    const { yes = 0, no = 0 } = summary?.parking ?? {};
    if (yes === 0 && no === 0) {
      rows.push({ id: 'parking', claim: 'Estacionamiento', stated: 'sin datos aún' });
    } else if (yes >= no) {
      rows.push({
        id: 'parking',
        claim: 'Hay estacionamiento',
        proof: yes === 1 ? 'confirmado en 1 visita' : `confirmado en ${yes} visitas`,
      });
    } else {
      rows.push({
        id: 'parking',
        claim: 'Sin estacionamiento',
        proof: no === 1 ? 'confirmado en 1 visita' : `confirmado en ${no} visitas`,
      });
    }
  }

  return rows;
}

async function PlaceContent({ params }: Props) {
  const { city, placeSlug } = await params;
  const result = await getPublicPlace(city, placeSlug);

  if (result.status === 'redirect') redirect(result.to);
  if (result.status === 'not_found') notFound();

  const { place, summary } = result;
  const meta = placeMetaLine(place);
  const hasScore = !!summary && summary.raters > 0 && summary.avg_rating != null;
  const location = summary?.location ?? null;
  const maxBucket = Math.max(...(summary?.distribution ?? []).map((b) => b.count), 1);
  const facts = buildFacts(place, summary);

  // Structured data (JSON-LD) for search engines.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FoodEstablishment',
    name: place.name,
    url: placeWebUrl(place.city?.slug ?? city, place.slug),
    address: place.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: place.address,
          addressLocality: place.city?.name ?? 'Caracas',
          addressCountry: 'VE',
        }
      : undefined,
    geo: location
      ? { '@type': 'GeoCoordinates', latitude: location.lat, longitude: location.lng }
      : undefined,
    aggregateRating: hasScore
      ? {
          '@type': 'AggregateRating',
          ratingValue: Number(summary.avg_rating),
          bestRating: 10,
          worstRating: 1,
          ratingCount: summary.raters,
        }
      : undefined,
  };

  return (
    <PublicShell deepLink={appDeepLink(`place/${place.slug}`)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="flex flex-col gap-8">
        <section className="flex flex-col gap-1.5">
          <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
            {place.name}
          </h1>
          {meta ? <p className="text-sm leading-5 text-text-muted">{meta}</p> : null}
          {place.address ? <p className="text-sm leading-5 text-text-muted">{place.address}</p> : null}

          {location || place.instagram ? (
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {location ? (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center text-sm text-text underline underline-offset-4 hover:opacity-75"
                >
                  Cómo llegar
                </a>
              ) : null}
              {place.instagram ? (
                <a
                  href={`https://instagram.com/${place.instagram}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center text-sm text-text underline underline-offset-4 hover:opacity-75"
                >
                  @{place.instagram}
                </a>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Primary contact actions: WhatsApp is the one filled Proof Green CTA (DESIGN.md). */}
        {place.whatsapp || place.instagram ? (
          <div className="flex flex-wrap gap-3">
            {place.whatsapp ? (
              <a
                href={whatsappLink(place.whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-proof px-5 text-base font-medium text-on-proof transition-opacity hover:opacity-90"
              >
                WhatsApp
              </a>
            ) : place.instagram ? (
              <a
                href={`https://instagram.com/${place.instagram}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-text px-5 text-base font-medium text-text transition-colors hover:bg-surface"
              >
                Instagram
              </a>
            ) : null}
            <a
              href={appDeepLink(`place/${place.slug}`)}
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-text px-5 text-base font-medium text-text transition-colors hover:bg-surface"
            >
              Ver en la app
            </a>
          </div>
        ) : null}

        {/* Score claim + proof distribution */}
        {hasScore ? (
          <section
            aria-label={`Puntaje ${formatScore(Number(summary.avg_rating))} de 10, de ${summary.raters} personas reales`}
            className="flex flex-col gap-5 rounded-2xl bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-1">
                <span className="text-[52px] leading-[52px] font-extrabold tracking-[-0.04em] tabular-nums text-text">
                  {formatScore(Number(summary.avg_rating))}
                </span>
                <span className="text-sm text-text-muted tabular-nums">/10</span>
              </div>
              <p className="text-xs font-extrabold tracking-[0.01em] tabular-nums text-proof">
                {summary.raters === 1
                  ? 'de 1 persona real'
                  : `de ${summary.raters} personas reales`}
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:max-w-[220px]">
              {summary.distribution.map((bucket) => {
                const widthPct = Math.round((bucket.count / maxBucket) * 100);
                return (
                  <div key={bucket.label} className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="w-9 text-text-muted">{bucket.label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-text"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-text-muted">{bucket.count}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl bg-surface p-5">
            <h2 className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
              Todavía sin visitas
            </h2>
            <p className="mt-1 text-sm leading-5 text-text-muted">
              Cuando alguien publique su visita en {APP_NAME}, aquí verás el puntaje, el gasto por
              persona y cómo se paga.
            </p>
          </section>
        )}

        {/* Fixed 4:5 photo plates */}
        {summary && summary.photos.length > 0 ? (
          <section aria-label="Fotos de visitas" className="-mx-4 px-4">
            <div className="flex gap-3 overflow-x-auto pb-2">
              {summary.photos.map((photo) => (
                <figure key={photo.id} className="w-48 shrink-0">
                  <div className="aspect-4/5 overflow-hidden rounded-xl bg-surface">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={postPhotoUrl(photo.path, true)}
                      alt={`Foto de ${place.name} por @${photo.author}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <figcaption className="mt-1.5 text-xs text-text-muted">
                    @{photo.author}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {/* Practical facts: claim -> proof */}
        <section aria-label="Datos prácticos">
          <div className="divide-y divide-line border-y border-line">
            {facts.map((fact) => (
              <div
                key={fact.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3.5"
              >
                <div>
                  <p className="text-base leading-6 font-extrabold text-text">{fact.claim}</p>
                  {fact.detail ? (
                    <p className="text-xs leading-4 text-text-muted">{fact.detail}</p>
                  ) : null}
                </div>
                {fact.proof ? (
                  <span className="text-xs font-extrabold tabular-nums text-proof">
                    {fact.proof}
                  </span>
                ) : (
                  <span className="text-xs text-text-muted">{fact.stated}</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Top recommended dishes */}
        {summary && summary.dishes.length > 0 ? (
          <section aria-labelledby="dishes-heading" className="flex flex-col gap-3">
            <h2 id="dishes-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
              Qué pedir
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {summary.dishes.map((dish) => (
                <li
                  key={dish.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3.5"
                >
                  <span className="text-base font-extrabold text-text">{dish.name}</span>
                  {dish.recommended > 0 ? (
                    <span className="text-xs font-extrabold tabular-nums text-proof">
                      {dish.recommended === 1
                        ? '1 lo recomienda'
                        : `${dish.recommended} lo recomiendan`}
                    </span>
                  ) : (
                    <span className="text-xs tabular-nums text-text-muted">
                      {dish.mentions === 1
                        ? 'pedido en 1 visita'
                        : `pedido en ${dish.mentions} visitas`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Recent visits */}
        {summary && summary.recent.length > 0 ? (
          <section aria-labelledby="visits-heading" className="flex flex-col gap-3">
            <h2 id="visits-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
              Visitas recientes
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {summary.recent.map((visit) => {
                const visitDetails = [
                  formatDate(`${visit.visited_on}T12:00:00Z`),
                  SERVICE_MODE_LABELS[visit.mode],
                  visit.spend != null ? formatUsd(Number(visit.spend)) : null,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <li key={visit.id} className="flex gap-4 py-4">
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <Link
                          href={profileWebPath(visit.author.username)}
                          className="text-base font-extrabold text-text hover:underline"
                        >
                          {visit.author.display_name}
                        </Link>
                        <span className="text-base font-extrabold tabular-nums text-text">
                          {visit.rating}/10
                        </span>
                      </div>
                      <p className="text-xs tabular-nums text-text-muted">{visitDetails}</p>
                      {visit.body ? (
                        <p className="mt-1 text-sm leading-5 text-text">{visit.body}</p>
                      ) : null}
                    </div>
                    {visit.cover ? (
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={postPhotoUrl(visit.cover, true)}
                          alt={`Visita de @${visit.author.username}`}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </article>
    </PublicShell>
  );
}

function PlaceSkeleton() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-4">
        <div className="h-9 w-2/3 rounded-md bg-surface" />
        <div className="h-5 w-1/2 rounded-md bg-surface" />
        <div className="mt-4 h-32 rounded-2xl bg-surface" />
      </div>
    </PublicShell>
  );
}

export default function PlacePage(props: Props) {
  return (
    <Suspense fallback={<PlaceSkeleton />}>
      <PlaceContent params={props.params} />
    </Suspense>
  );
}
