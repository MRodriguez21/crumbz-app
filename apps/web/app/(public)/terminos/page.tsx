import { APP_NAME, SUPPORT_EMAIL } from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicShell } from '@/src/components/public-shell';

export const metadata: Metadata = {
  title: 'Términos de uso',
  description: `Reglas de uso, contenido publicado y moderación en ${APP_NAME}.`,
};

const UPDATED_ON = '28 de noviembre de 2026';

export default function TermsPage() {
  return (
    <PublicShell>
      <article className="flex flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
            Términos de uso
          </h1>
          <p className="text-sm text-text-muted">Última actualización: {UPDATED_ON}</p>
          <p className="mt-1 text-base leading-6 text-text-muted">
            Al usar la app o las páginas web de {APP_NAME} aceptas estas condiciones. Las escribimos
            en lenguaje claro para que sepas qué esperar de nosotros y qué esperamos de la
            comunidad.
          </p>
        </header>

        <section aria-labelledby="purpose" className="flex flex-col gap-2">
          <h2 id="purpose" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            1. Qué es {APP_NAME}
          </h2>
          <p className="text-base leading-6 text-text-muted">
            {APP_NAME} es una comunidad para descubrir restaurantes y emprendimientos de comida en
            Venezuela a partir de visitas reales. Los puntajes y datos prácticos provienen de lo que
            reportan las personas que fueron; nadie puede pagar para modificar una calificación ni
            comprar reseñas.
          </p>
        </section>

        <section aria-labelledby="account" className="flex flex-col gap-2">
          <h2 id="account" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            2. Tu cuenta
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Eres responsable de la actividad de tu cuenta y de elegir un{' '}
            <span className="font-extrabold text-text">@usuario</span> que no suplante a otra
            persona, restaurante o marca. Puedes cerrar o eliminar tu cuenta de forma permanente en
            cualquier momento desde la app o siguiendo las instrucciones en{' '}
            <Link href="/eliminar-cuenta" className="font-extrabold text-text underline">
              Eliminar cuenta
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="rules" className="flex flex-col gap-3">
          <h2 id="rules" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            3. Contenido y conducta de la comunidad
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Publica solo experiencias reales, fotos tuyas y datos honestos. No está permitido:
          </p>
          <ul className="divide-y divide-line border-y border-line text-base leading-6">
            <li className="py-3.5">
              Publicar reseñas falsas, compradas o coordinadas para inflar o perjudicar a un lugar.
            </li>
            <li className="py-3.5">
              Subir spam, publicidad encubierta, enlaces maliciosos o información engañosa de
              contacto.
            </li>
            <li className="py-3.5">
              Acosar, insultar, discriminar o compartir datos privados de terceros sin permiso.
            </li>
            <li className="py-3.5">
              Subir imágenes ilegales, violentas, sexualmente explícitas o que infrinjan derechos de
              autor.
            </li>
          </ul>
        </section>

        <section aria-labelledby="license" className="flex flex-col gap-2">
          <h2 id="license" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            4. Derechos sobre lo que publicas
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Tus fotos, reseñas y listas siguen siendo tuyas. Al publicarlas en {APP_NAME}, nos das
            permiso no exclusivo y gratuito para almacenarlas, ajustarlas técnicamente (como generar
            miniaturas) y mostrarlas dentro de la app y en las páginas públicas de la web mientras
            mantengas ese contenido o tu cuenta activa.
          </p>
        </section>

        <section aria-labelledby="moderation" className="flex flex-col gap-2">
          <h2 id="moderation" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            5. Moderación y seguridad
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Cualquier usuario puede reportar lugares, visitas o perfiles y bloquear cuentas desde la
            app. Podemos retirar contenido o suspender cuentas que incumplan estas reglas para
            proteger la confianza de la comunidad.
          </p>
        </section>

        <section aria-labelledby="disclaimer" className="flex flex-col gap-2">
          <h2 id="disclaimer" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            6. Información práctica y disponibilidad
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Los precios, métodos de pago, horarios, estacionamiento y cobertura de delivery pueden
            cambiar sin aviso por parte de cada comercio. {APP_NAME} ofrece los datos tal como los
            reporta la comunidad y no intermedia pedidos, pagos ni entregas.
          </p>
        </section>

        <section aria-labelledby="contact" className="flex flex-col gap-2">
          <h2 id="contact" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            7. Cambios y contacto
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Podemos actualizar estos términos cuando evolucione el servicio, indicando siempre la
            fecha de actualización arriba. Consulta también nuestra{' '}
            <Link href="/privacidad" className="font-extrabold text-text underline">
              Política de privacidad
            </Link>
            . Para soporte o moderación, escríbenos a{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-text underline">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      </article>
    </PublicShell>
  );
}
