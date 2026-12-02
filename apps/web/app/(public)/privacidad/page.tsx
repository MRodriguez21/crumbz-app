import { APP_NAME, SUPPORT_EMAIL } from '@crumbz/shared';
import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicShell } from '@/src/components/public-shell';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description: `Qué datos recopila ${APP_NAME}, cómo los usamos y cómo puedes controlarlos o borrar tu cuenta.`,
};

const UPDATED_ON = '28 de noviembre de 2026';

export default function PrivacyPage() {
  return (
    <PublicShell>
      <article className="flex flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-text">
            Política de privacidad
          </h1>
          <p className="text-sm text-text-muted">Última actualización: {UPDATED_ON}</p>
          <p className="mt-1 text-base leading-6 text-text-muted">
            En {APP_NAME} recopilamos solo los datos necesarios para que puedas descubrir dónde
            comer, publicar tus visitas y compartir tus listas. No vendemos tus datos personales.
          </p>
        </header>

        <section aria-labelledby="data-collected" className="flex flex-col gap-3">
          <h2 id="data-collected" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            1. Qué datos recopilamos
          </h2>
          <ul className="divide-y divide-line border-y border-line text-base leading-6">
            <li className="py-3.5">
              <strong className="font-extrabold">Cuenta e identidad:</strong> correo electrónico e
              identificador del proveedor con el que inicias sesión (Google o Apple), más el nombre,{' '}
              <span className="font-extrabold">@usuario</span>, biografía, ciudad y foto de perfil
              que tú elijas.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Contenido que publicas:</strong> visitas (puntaje,
              modalidad, gasto aproximado, métodos de pago, estacionamiento, platos y comentario),
              fotos subidas, listas públicas o privadas, lugares guardados en «Quiero ir», «me
              gusta» y personas a las que sigues.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Ubicación (solo cuando la pides):</strong> usamos
              tu ubicación únicamente mientras usas «Cerca de mí» en Explorar o al marcar dónde queda
              un lugar nuevo. Nunca rastreamos tu ubicación en segundo plano ni almacenamos tu
              historial de desplazamientos.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Seguridad y moderación:</strong> registros de
              cuentas bloqueadas y reportes enviados para mantener la plataforma segura.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Uso técnico y diagnóstico:</strong> eventos
              agregados de funcionamiento y errores técnicos para mejorar la estabilidad y la
              velocidad de la app.
            </li>
          </ul>
        </section>

        <section aria-labelledby="how-used" className="flex flex-col gap-3">
          <h2 id="how-used" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            2. Cómo usamos esa información
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Usamos tus datos para autenticar tu sesión, mostrar tu perfil, calcular puntajes y datos
            prácticos agregados en las páginas de lugares (incluyendo enlaces web compartibles),
            ocultar contenido de cuentas que bloquees y prevenir spam o reseñas falsas.
          </p>
          <p className="text-base leading-6 text-text-muted">
            Tus visitas, perfil público y listas marcadas como públicas pueden verse tanto en la app
            como en las páginas web públicas de {APP_NAME}. Tus listas privadas, «Quiero ir» y
            cuentas bloqueadas son visibles solo para ti.
          </p>
        </section>

        <section aria-labelledby="providers" className="flex flex-col gap-3">
          <h2 id="providers" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            3. Proveedores de infraestructura
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Para operar {APP_NAME} nos apoyamos en proveedores especializados que procesan datos
            únicamente para prestar su servicio:
          </p>
          <ul className="divide-y divide-line border-y border-line text-base leading-6">
            <li className="py-3.5">
              <strong className="font-extrabold">Supabase:</strong> base de datos, autenticación y
              almacenamiento de fotos.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Google y Apple:</strong> inicio de sesión seguro y
              distribución de la aplicación en sus tiendas.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">OpenFreeMap / OpenStreetMap:</strong> carga de
              mapas en Explorar.
            </li>
            <li className="py-3.5">
              <strong className="font-extrabold">Vercel y PostHog:</strong> alojamiento de páginas
              web públicas y métricas agregadas de producto.
            </li>
          </ul>
        </section>

        <section aria-labelledby="rights" className="flex flex-col gap-3">
          <h2 id="rights" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            4. Tus controles y eliminación de datos
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Puedes editar tu perfil, gestionar tus listas públicas o privadas, bloquear usuarios y
            eliminar tu cuenta en cualquier momento desde la app. Al eliminar tu cuenta se borran de
            inmediato tu acceso, perfil, visitas, fotos, listas, «Quiero ir», seguimientos y
            bloqueos.
          </p>
          <p className="text-base leading-6 text-text-muted">
            Consulta los detalles completos en{' '}
            <Link href="/eliminar-cuenta" className="font-extrabold text-text underline">
              cómo eliminar tu cuenta
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="minors" className="flex flex-col gap-2">
          <h2 id="minors" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            5. Menores de edad
          </h2>
          <p className="text-base leading-6 text-text-muted">
            {APP_NAME} está dirigida a personas mayores de 13 años. Si crees que un menor ha creado
            una cuenta sin autorización, escríbenos para revisarlo y eliminarla.
          </p>
        </section>

        <section aria-labelledby="contact" className="flex flex-col gap-2">
          <h2 id="contact" className="text-xl leading-7 font-extrabold tracking-[-0.015em]">
            6. Contacto
          </h2>
          <p className="text-base leading-6 text-text-muted">
            Si tienes preguntas sobre esta política o quieres ejercer tus derechos sobre tus datos,
            escríbenos a{' '}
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
