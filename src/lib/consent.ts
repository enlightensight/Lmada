'use client';

/**
 * Reads and writes the visitor's cookie consent in the same cookie, format and event as the CookieYes plugin of
 * the main Lambda website, so one choice covers both sites (they share the domain www.lambda-cro.com).
 *
 * Cookie value (comma separated):
 *   consentid:<32 chars>,consent:yes|no,action:yes|,necessary:yes,functional:yes|no,analytics:..,performance:..,advertisement:..
 * "action" is empty until the visitor has chosen; the banner shows while it is empty.
 *
 * Anything that sets non-essential cookies must wait for consent: wrap it in <ConsentGate category="analytics">
 * (src/components/ConsentGate.tsx) or check `hasConsent('analytics')` and listen for CONSENT_EVENT.
 */
import { useSyncExternalStore } from 'react';
import { CONSENT_CATEGORIES, CONSENT_COOKIE, CONSENT_DAYS, type ConsentCategory } from '@/data/privacy';

export const CONSENT_EVENT = 'cookieyes_consent_update';
/** Fired by the footer's "Cookie Settings" link to reopen the preference centre. */
export const OPEN_PREFERENCES_EVENT = 'lambda:open-cookie-preferences';

export interface ConsentState {
  consentid: string;
  consent: 'yes' | 'no' | '';
  action: 'yes' | '';
  categories: Record<ConsentCategory, boolean>;
}

const SLUGS = CONSENT_CATEGORIES.map((c) => c.slug);

function readCookie(): Record<string, string> {
  if (typeof document === 'undefined') return {};
  const match = new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`).exec(document.cookie);
  if (!match) return {};
  return decodeURIComponent(match[1])
    .split(',')
    .reduce<Record<string, string>>((acc, pair) => {
      const [key, value] = pair.split(':');
      if (key) acc[key] = value ?? '';
      return acc;
    }, {});
}

function randomId(length = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function getConsent(): ConsentState {
  const raw = readCookie();
  const categories = Object.fromEntries(
    SLUGS.map((slug) => [slug, slug === 'necessary' ? true : raw[slug] === 'yes'])
  ) as Record<ConsentCategory, boolean>;
  return {
    consentid: raw.consentid || '',
    consent: raw.consent === 'yes' ? 'yes' : raw.consent === 'no' ? 'no' : '',
    action: raw.action === 'yes' ? 'yes' : '',
    categories,
  };
}

/** True once the visitor has made a choice (accepted, rejected, saved or closed the banner). */
export function hasChosen(): boolean {
  return getConsent().action === 'yes';
}

export function hasConsent(category: ConsentCategory): boolean {
  return category === 'necessary' || getConsent().categories[category];
}

/**
 * Saves a choice. `mode` follows the plugin: "all" accepts every category, "reject" keeps only Necessary,
 * "custom" saves the given toggles, "close" (the banner's X) records that the banner was dismissed and
 * leaves the optional categories off.
 */
export function saveConsent(mode: 'all' | 'reject' | 'custom' | 'close', choices?: Partial<Record<ConsentCategory, boolean>>) {
  const current = getConsent();
  const categories = Object.fromEntries(
    SLUGS.map((slug) => {
      if (slug === 'necessary') return [slug, true];
      if (mode === 'all') return [slug, true];
      if (mode === 'custom') return [slug, Boolean(choices?.[slug])];
      if (mode === 'close') return [slug, current.categories[slug]];
      return [slug, false];
    })
  ) as Record<ConsentCategory, boolean>;

  const consent = mode === 'close' ? current.consent || 'no' : mode === 'reject' ? 'no' : 'yes';
  const parts = [
    `consentid:${current.consentid || randomId()}`,
    `consent:${consent}`,
    'action:yes',
    ...SLUGS.map((slug) => `${slug}:${categories[slug] ? 'yes' : 'no'}`),
  ];
  const expires = new Date(Date.now() + CONSENT_DAYS * 24 * 60 * 60 * 1000).toUTCString();
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  // path=/ (not the /CDMOtest sub-folder) so the main Lambda site reads the same choice
  document.cookie = `${CONSENT_COOKIE}=${parts.join(',')}; expires=${expires}; path=/; SameSite=Strict${secure}`;

  const accepted = SLUGS.filter((slug) => categories[slug]);
  const rejected = SLUGS.filter((slug) => !categories[slug]);
  clearRejectedCookies(rejected);
  document.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { accepted, rejected } }));
}

/** Removes the cookies of rejected categories (as CookieYes does), on this host and its parent domains. */
function clearRejectedCookies(rejected: ConsentCategory[]) {
  const patterns = CONSENT_CATEGORIES.filter((c) => rejected.includes(c.slug)).flatMap((c) =>
    c.cookies.flatMap((cookie) => cookie.clear ?? [])
  );
  if (!patterns.length) return;
  const matches = (name: string) =>
    patterns.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));
  const labels = window.location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < labels.length - 1; i++) domains.push(`; domain=.${labels.slice(i).join('.')}`);
  for (const pair of document.cookie.split('; ')) {
    const name = pair.split('=')[0];
    if (!name || !matches(name)) continue;
    for (const domain of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  }
}

// React hook: the raw consent cookie, updated when a choice is saved here or (on tab focus) on the main site.
function subscribe(onChange: () => void) {
  document.addEventListener(CONSENT_EVENT, onChange);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    document.removeEventListener(CONSENT_EVENT, onChange);
    document.removeEventListener('visibilitychange', onChange);
  };
}
const cookieSnapshot = () => new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`).exec(document.cookie)?.[1] ?? '';

/**
 * The visitor's consent, or null during server rendering and hydration (render nothing consent-dependent then).
 * Components re-render when the choice changes.
 */
export function useConsent(): ConsentState | null {
  const raw = useSyncExternalStore(subscribe, cookieSnapshot, () => null);
  // `raw` only drives re-rendering; getConsent() parses the same cookie
  return raw === null ? null : getConsent();
}
