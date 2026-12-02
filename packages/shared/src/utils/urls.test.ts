import { describe, expect, it } from 'vitest';

import {
  DELETE_ACCOUNT_URL,
  PRIVACY_URL,
  TERMS_URL,
  appDeepLink,
  listWebPath,
  listWebUrl,
  placeWebPath,
  placeWebUrl,
  profileWebPath,
  profileWebUrl,
  whatsappLink,
} from './urls';

describe('public URL helpers', () => {
  it('builds canonical place paths and URLs', () => {
    expect(placeWebPath('Caracas', 'arepera-chacao')).toBe('/caracas/arepera-chacao');
    expect(placeWebUrl('caracas', 'arepera-chacao')).toBe(
      'https://getcrumbz.com/caracas/arepera-chacao',
    );
    expect(placeWebUrl('caracas', 'arepera-chacao', 'https://preview.getcrumbz.com/')).toBe(
      'https://preview.getcrumbz.com/caracas/arepera-chacao',
    );
  });

  it('normalizes usernames for profile URLs', () => {
    expect(profileWebPath('  @Manuel.Prueba  ')).toBe('/u/manuel.prueba');
    expect(profileWebUrl('manuel.prueba')).toBe('https://getcrumbz.com/u/manuel.prueba');
  });

  it('builds public list URLs and deep links', () => {
    expect(listWebPath('1234')).toBe('/l/1234');
    expect(listWebUrl('1234')).toBe('https://getcrumbz.com/l/1234');
    expect(appDeepLink('/place/arepera-chacao')).toBe('crumbz://place/arepera-chacao');
  });

  it('strips non-digits for WhatsApp links and exposes legal URLs', () => {
    expect(whatsappLink('+58 412-555 0102')).toBe('https://wa.me/584125550102');
    expect(PRIVACY_URL).toBe('https://getcrumbz.com/privacidad');
    expect(TERMS_URL).toBe('https://getcrumbz.com/terminos');
    expect(DELETE_ACCOUNT_URL).toBe('https://getcrumbz.com/eliminar-cuenta');
  });
});
