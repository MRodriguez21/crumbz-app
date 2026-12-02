import { APP_NAME, SUPPORT_EMAIL } from '@crumbz/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';

type Props = {
  /** Optional deep link into the mobile app (`crumbz://...`). */
  deepLink?: string;
  children: ReactNode;
};

/** Shared warm-stone page shell for every public crumbz route (flat hairlines, zero chrome bloat). */
export function PublicShell({ deepLink, children }: Props) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-6 sm:py-10">
      <header className="flex min-h-12 items-center justify-between gap-4 border-b border-line pb-4">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center text-lg font-extrabold tracking-[-0.03em] text-text hover:opacity-80"
        >
          {APP_NAME}
        </Link>
        {deepLink ? (
          <a
            href={deepLink}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium text-text transition-colors hover:bg-surface"
          >
            Abrir en la app
          </a>
        ) : null}
      </header>

      <main className="flex flex-1 flex-col py-8">{children}</main>

      <footer className="mt-auto border-t border-line pt-6 text-sm text-text-muted">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/privacidad" className="inline-flex min-h-11 items-center hover:text-text hover:underline">
            Privacidad
          </Link>
          <Link href="/terminos" className="inline-flex min-h-11 items-center hover:text-text hover:underline">
            Términos
          </Link>
          <Link href="/eliminar-cuenta" className="inline-flex min-h-11 items-center hover:text-text hover:underline">
            Eliminar cuenta
          </Link>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex min-h-11 items-center hover:text-text hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
        <p className="mt-2 text-xs text-text-muted">{APP_NAME} · Dónde comer en Venezuela</p>
      </footer>
    </div>
  );
}
