import {
  APP_NAME,
  SERVICE_MODE_LABELS,
  appDeepLink,
  formatDate,
  formatUsd,
  listWebPath,
  placeWebPath,
  profileWebUrl,
} from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PublicShell } from '@/src/components/public-shell';
import { getPublicProfile } from '@/src/lib/public-data';
import { avatarPhotoUrl, postPhotoUrl } from '@/src/lib/storage';

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const data = await getPublicProfile(username);

  if (!data) {
    return { title: 'Perfil no encontrado', robots: { index: false, follow: false } };
  }

  const { profile, lists } = data;
  const statsBit = [
    `${profile.posts_count} ${profile.posts_count === 1 ? 'visita' : 'visitas'}`,
    lists.length > 0 ? `${lists.length} ${lists.length === 1 ? 'lista' : 'listas'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const description = profile.bio
    ? `${profile.bio} — ${statsBit} en ${APP_NAME}.`
    : `${profile.display_name} (@${profile.username}) en ${APP_NAME}: ${statsBit}.`;
  const canonicalUrl = profileWebUrl(profile.username);

  return {
    title: `${profile.display_name} (@${profile.username})`,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${profile.display_name} (@${profile.username}) · ${APP_NAME}`,
      description,
      url: canonicalUrl,
      siteName: APP_NAME,
      locale: 'es_VE',
      type: 'profile',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${profile.display_name} (@${profile.username}) · ${APP_NAME}`,
      description,
    },
  };
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

async function ProfileContent({ params }: Props) {
  const { username } = await params;
  const data = await getPublicProfile(username);

  if (!data) notFound();

  const { profile, lists, visits } = data;
  const avatar = avatarPhotoUrl(profile.avatar_path);

  const stats = [
    { label: 'visitas', value: profile.posts_count },
    { label: 'listas', value: lists.length },
    { label: 'seguidores', value: profile.followers_count },
    { label: 'siguiendo', value: profile.following_count },
  ];

  return (
    <PublicShell deepLink={appDeepLink(`user/${profile.username}`)}>
      <article className="flex flex-col gap-8">
        <section className="flex flex-col gap-4">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-surface text-xl font-extrabold text-text">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar}
                alt={`Foto de ${profile.display_name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials(profile.display_name)}</span>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
              {profile.display_name}
            </h1>
            <p className="text-sm text-text-muted">
              @{profile.username}
              {profile.city?.name ? ` · ${profile.city.name}` : ''}
            </p>
          </div>

          {profile.bio ? <p className="text-base leading-6 text-text">{profile.bio}</p> : null}
        </section>

        <section
          aria-label="Estadísticas"
          className="grid grid-cols-4 divide-x divide-line border-y border-line"
        >
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center py-3.5">
              <span className="text-xl font-extrabold tabular-nums text-text">{s.value}</span>
              <span className="text-xs text-text-muted">{s.label}</span>
            </div>
          ))}
        </section>

        {lists.length > 0 ? (
          <section aria-labelledby="lists-heading" className="flex flex-col gap-3">
            <h2 id="lists-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
              Listas públicas
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {lists.map((list) => {
                const count = list.items.length;
                const meta = [
                  list.is_ranked ? 'Ranking' : 'Lista',
                  list.tag?.name,
                  `${count} ${count === 1 ? 'lugar' : 'lugares'}`,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <li key={list.id}>
                    <Link
                      href={listWebPath(list.id)}
                      className="flex min-h-14 flex-col justify-center py-3 transition-colors hover:bg-surface/60"
                    >
                      <span className="text-base font-extrabold text-text">{list.title}</span>
                      <span className="text-xs tabular-nums text-text-muted">{meta}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="visits-heading" className="flex flex-col gap-3">
          <h2 id="visits-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            Visitas
          </h2>
          {visits.length === 0 ? (
            <p className="text-sm text-text-muted">Todavía no ha publicado visitas.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {visits.map((visit) => {
                const cover = [...visit.photos].sort((a, b) => a.position - b.position)[0];
                const meta = [
                  formatDate(`${visit.visited_on}T12:00:00Z`),
                  SERVICE_MODE_LABELS[visit.mode],
                  visit.spend_per_person_usd != null
                    ? formatUsd(Number(visit.spend_per_person_usd))
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                const placeHref =
                  visit.place?.slug && visit.place.city?.slug
                    ? placeWebPath(visit.place.city.slug, visit.place.slug)
                    : null;

                return (
                  <li key={visit.id} className="flex gap-4 py-4">
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-3">
                        {placeHref ? (
                          <Link
                            href={placeHref}
                            className="text-base font-extrabold text-text hover:underline"
                          >
                            {visit.place?.name}
                          </Link>
                        ) : (
                          <span className="text-base font-extrabold text-text">
                            {visit.place?.name ?? 'Lugar no disponible'}
                          </span>
                        )}
                        <span className="text-base font-extrabold tabular-nums text-text">
                          {visit.rating}/10
                        </span>
                      </div>
                      <p className="text-xs tabular-nums text-text-muted">{meta}</p>
                      {visit.body ? (
                        <p className="mt-1 text-sm leading-5 text-text">{visit.body}</p>
                      ) : null}
                    </div>
                    {cover ? (
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={postPhotoUrl(cover.storage_path, true)}
                          alt={visit.place?.name ?? 'Foto de visita'}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </article>
    </PublicShell>
  );
}

function ProfileSkeleton() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-4">
        <div className="h-20 w-20 rounded-full bg-surface" />
        <div className="h-9 w-1/2 rounded-md bg-surface" />
        <div className="h-5 w-1/3 rounded-md bg-surface" />
      </div>
    </PublicShell>
  );
}

export default function ProfilePage(props: Props) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent params={props.params} />
    </Suspense>
  );
}
