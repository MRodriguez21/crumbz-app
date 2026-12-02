import { APP_NAME, formatScore, placeWebPath } from '@crumbz/shared';
import Link from 'next/link';
import { Suspense } from 'react';

import { PublicShell } from '@/src/components/public-shell';
import { getHomePlaces } from '@/src/lib/public-data';

async function HomePlacesList() {
  const places = await getHomePlaces();

  if (places.length === 0) {
    return (
      <p className="border-t border-line pt-6 text-sm text-text-muted">
        Pronto verás aquí los lugares más visitados por la comunidad.
      </p>
    );
  }

  return (
    <section aria-labelledby="catalog-heading" className="flex flex-col gap-3">
      <h2 id="catalog-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
        Lugares en {APP_NAME}
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {places.map((place) => {
          const citySlug = place.city?.slug ?? 'caracas';
          const tags = place.tags
            .map((t) => t.tag?.name)
            .filter((n): n is string => Boolean(n))
            .slice(0, 2);
          const deliveryOnly = !place.service_modes.includes('dine_in');
          const meta = [
            tags.join(', '),
            deliveryOnly ? 'Solo delivery / pick-up' : null,
            place.area?.name,
            place.city?.name,
          ]
            .filter(Boolean)
            .join(' · ');
          const avg = place.posts_count > 0 ? place.rating_sum / place.posts_count : null;

          return (
            <li key={place.id}>
              <Link
                href={placeWebPath(citySlug, place.slug)}
                className="flex min-h-16 items-center justify-between gap-4 py-3.5 transition-colors hover:bg-surface/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-extrabold text-text">{place.name}</p>
                  {meta ? <p className="truncate text-xs text-text-muted">{meta}</p> : null}
                </div>
                {avg != null ? (
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-base font-extrabold text-text">{formatScore(avg)}</p>
                    <p className="text-xs font-extrabold text-proof">
                      {place.posts_count === 1 ? '1 visita' : `${place.posts_count} visitas`}
                    </p>
                  </div>
                ) : (
                  <span className="shrink-0 text-xs text-text-muted">Sin visitas</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function HomePage() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-3">
          <h1 className="text-[36px] leading-10 font-extrabold tracking-[-0.03em] text-text">
            Dónde comer en Venezuela, dicho por gente que fue.
          </h1>
          <p className="text-base leading-6 text-text-muted">
            Cada puntaje te dice cuántas personas reales lo respaldan. Gasto por persona en USD,
            métodos de pago y platos recomendados sin publicidad disfrazada.
          </p>
        </section>

        <Suspense
          fallback={
            <div className="flex flex-col gap-3">
              <div className="h-7 w-40 rounded-md bg-surface" />
              <div className="h-20 rounded-xl bg-surface" />
            </div>
          }
        >
          <HomePlacesList />
        </Suspense>
      </div>
    </PublicShell>
  );
}
