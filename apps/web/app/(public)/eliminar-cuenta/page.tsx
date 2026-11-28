import { APP_NAME, SUPPORT_EMAIL } from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Eliminar cuenta',
  description: `Cómo eliminar tu cuenta de ${APP_NAME} y qué ocurre con tus datos.`,
};

const IN_APP_STEPS = [
  'Abre la app de crumbz e inicia sesión en tu cuenta.',
  'Ve a la pestaña Perfil.',
  'Baja hasta Cuenta y privacidad y toca Eliminar cuenta.',
  'Escribe tu @usuario para confirmar y toca Eliminar cuenta para siempre.',
] as const;

const DELETED_DATA = [
  'Tu cuenta de acceso (correo y proveedor vinculado).',
  'Tu perfil público, nombre, @usuario, biografía y foto de avatar.',
  'Todas tus visitas, puntajes, reseñas y fotos subidas.',
  'Tus listas, lugares guardados en «Quiero ir», me gusta, seguidores y bloqueos.',
] as const;

export default function DeleteAccountPage() {
  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `Solicitud de eliminación de cuenta en ${APP_NAME}`,
  )}&body=${encodeURIComponent(
    'Hola equipo de crumbz,\n\nQuiero solicitar la eliminación permanente de mi cuenta.\n\nMi @usuario o correo registrado es: ',
  )}`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-10 sm:py-16">
      <header className="border-b border-line pb-6">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center text-sm font-extrabold tracking-[-0.02em] text-text hover:underline"
        >
          {APP_NAME}
        </Link>
        <h1 className="mt-2 text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
          Eliminar tu cuenta
        </h1>
        <p className="mt-2 text-base leading-6 text-text-muted">
          Puedes borrar tu cuenta de {APP_NAME} de forma permanente e inmediata desde la app, o
          pedirnos ayuda por correo si ya la desinstalaste.
        </p>
      </header>

      <main className="flex flex-col gap-10 py-8">
        <section aria-labelledby="in-app-heading" className="flex flex-col gap-3">
          <h2 id="in-app-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            Desde la app (inmediato)
          </h2>
          <ol className="divide-y divide-line border-y border-line">
            {IN_APP_STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 py-3.5 text-base leading-6">
                <span className="w-5 shrink-0 font-extrabold tabular-nums text-text-muted">
                  {i + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="deleted-heading" className="flex flex-col gap-3">
          <h2 id="deleted-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            Qué datos se borran
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {DELETED_DATA.map((item) => (
              <li key={item} className="py-3.5 text-base leading-6">
                {item}
              </li>
            ))}
          </ul>
          <p className="text-sm leading-5 text-text-muted">
            La eliminación es irreversible y se ejecuta al instante en nuestros servidores y en el
            almacenamiento de fotos.
          </p>
        </section>

        <section aria-labelledby="retained-heading" className="flex flex-col gap-2">
          <h2 id="retained-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            Qué permanece en el catálogo público
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Los restaurantes, emprendimientos y nombres de platos que hayas agregado al catálogo
            público de {APP_NAME} siguen visibles para la comunidad, desvinculados por completo de
            tu cuenta. Si enviaste reportes de moderación, se conserva únicamente el registro del
            reporte sin tu identidad.
          </p>
        </section>

        <section aria-labelledby="email-heading" className="flex flex-col gap-3">
          <h2 id="email-heading" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            Si ya desinstalaste la app
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Escríbenos desde el correo asociado a tu cuenta indicando tu{' '}
            <span className="font-extrabold text-text">@usuario</span>. Verificaremos tu identidad y
            eliminaremos tu cuenta y todos tus datos en un plazo máximo de 7 días.
          </p>
          <div className="pt-1">
            <a
              href={mailtoHref}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-inverse px-6 text-base font-medium text-text-on-inverse transition-opacity hover:opacity-85"
            >
              Solicitar eliminación por correo
            </a>
          </div>
          <p className="text-sm leading-5 text-text-muted">
            Correo de soporte y privacidad:{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-text underline">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </section>
      </main>

      <footer className="mt-auto border-t border-line pt-6 text-sm text-text-muted">
        {APP_NAME} · Venezuela
      </footer>
    </div>
  );
}
