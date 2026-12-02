import Link from 'next/link';

import { PublicShell } from '@/src/components/public-shell';

export default function NotFound() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-4 py-8">
        <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
          No encontramos esta página
        </h1>
        <p className="text-base leading-6 text-text-muted">
          Es posible que el enlace esté mal escrito o que este contenido ya no sea público.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-inverse px-6 text-base font-medium text-text-on-inverse transition-opacity hover:opacity-85"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
