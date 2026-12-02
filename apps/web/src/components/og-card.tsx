import { APP_NAME } from '@crumbz/shared';
import { colors } from '@crumbz/ui';
import { ImageResponse } from 'next/og';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_IMAGE_CONTENT_TYPE = 'image/png';

type OgCardProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Highlighted numeric score, e.g. `8,6/10`. */
  score?: string;
  /** Proof Green evidence line (strictly for real people / visit proof counts, per DESIGN.md). */
  proofLabel?: string;
  /** Neutral ink summary line for profiles and lists (no green outside proof). */
  metaLabel?: string;
  footer?: string;
};

/**
 * Generates a flat 1200×630 Open Graph PNG following "Dicho y probado":
 * warm stone neutrals + Proof Green strictly reserved for proof counts.
 */
export function renderOgCard({
  eyebrow,
  title,
  subtitle,
  score,
  proofLabel,
  metaLabel,
  footer = 'Dónde comer en Venezuela, dicho por gente que fue.',
}: OgCardProps) {
  const c = colors.light;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: c.background,
          color: c.text,
          padding: '64px 72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `2px solid ${c.line}`,
            paddingBottom: '24px',
          }}
        >
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>{APP_NAME}</div>
          <div style={{ fontSize: 24, fontWeight: 500, color: c.textMuted }}>{eyebrow}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              color: c.text,
            }}
          >
            {title.length > 52 ? `${title.slice(0, 51)}…` : title}
          </div>
          {subtitle ? (
            <div style={{ fontSize: 28, fontWeight: 500, color: c.textMuted }}>
              {subtitle.length > 90 ? `${subtitle.slice(0, 89)}…` : subtitle}
            </div>
          ) : null}

          {score || proofLabel || metaLabel ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: '24px',
                marginTop: '12px',
                padding: '24px 32px',
                backgroundColor: c.surface,
                borderRadius: '20px',
              }}
            >
              {score ? (
                <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: '-0.04em' }}>
                  {score}
                </div>
              ) : null}
              {proofLabel ? (
                <div style={{ fontSize: 30, fontWeight: 800, color: c.proof }}>{proofLabel}</div>
              ) : null}
              {!proofLabel && metaLabel ? (
                <div style={{ fontSize: 28, fontWeight: 800, color: c.text }}>{metaLabel}</div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            borderTop: `2px solid ${c.line}`,
            paddingTop: '24px',
            fontSize: 22,
            color: c.textMuted,
          }}
        >
          {footer}
        </div>
      </div>
    ),
    OG_IMAGE_SIZE,
  );
}
