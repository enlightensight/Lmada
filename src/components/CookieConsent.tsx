'use client';

/**
 * Cookie banner and preference centre, matching the main Lambda website (CookieYes "classic" bar with a pushdown
 * preference centre, GDPR: optional categories stay off until the visitor opts in). The choice is stored in the
 * same `cookieyes-consent` cookie the main site uses (src/lib/consent.ts), so it is shared between the two sites.
 */
import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import {
  CONSENT_CATEGORIES,
  CONSENT_TEXT,
  COOKIE_POLICY_URL,
  PRIVACY_POLICY_URL,
  type ConsentCategory,
} from '@/data/privacy';
import { OPEN_PREFERENCES_EVENT, getConsent, saveConsent, useConsent } from '@/lib/consent';

const BLUE = '#0D4E96';
const ORANGE = '#f58634';
const outlineBtn =
  'px-4 py-2.5 text-[13px] font-medium rounded-[2px] border border-white text-white bg-transparent hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors';
const solidBtn =
  'px-4 py-2.5 text-[13px] font-medium rounded-[2px] border text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors hover:brightness-95';

type Choices = Record<ConsentCategory, boolean>;

export default function CookieConsent() {
  const consent = useConsent();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [reopened, setReopened] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [expanded, setExpanded] = useState<ConsentCategory | null>(null);
  const [choices, setChoices] = useState<Choices>(() => ({
    necessary: true,
    functional: false,
    analytics: false,
    performance: false,
    advertisement: false,
  }));

  const openPreferences = () => {
    setChoices({ ...getConsent().categories });
    setPrefsOpen(true);
    setReopened(true);
  };

  // The footer's "Cookie Settings" link reopens the preferences
  useEffect(() => {
    const open = () => openPreferences();
    document.addEventListener(OPEN_PREFERENCES_EVENT, open);
    return () => document.removeEventListener(OPEN_PREFERENCES_EVENT, open);
  }, []);

  if (!consent) return null; // server render / hydration: the cookie is only known in the browser

  const visible = consent.action !== 'yes' || reopened;
  const close = () => {
    setPrefsOpen(false);
    setReopened(false);
  };
  const choose = (mode: 'all' | 'reject' | 'custom' | 'close') => {
    saveConsent(mode, mode === 'custom' ? choices : undefined);
    close();
  };

  if (!visible) {
    return (
      <button
        type="button"
        onClick={openPreferences}
        aria-label={CONSENT_TEXT.revisit}
        title={CONSENT_TEXT.revisit}
        className="fixed bottom-4 left-4 z-[55] w-11 h-11 rounded-full shadow-lg flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D4E96]"
        style={{ backgroundColor: BLUE }}
      >
        <CookieIcon />
      </button>
    );
  }

  return (
    <section
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-[60] text-white shadow-[0_-4px_24px_rgba(0,0,0,0.18)]"
      style={{ backgroundColor: BLUE }}
    >
      {prefsOpen && (
        <div className="max-h-[60vh] overflow-y-auto border-b border-white/20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-6">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold">{CONSENT_TEXT.preferencesTitle}</h2>
              <button type="button" onClick={() => setPrefsOpen(false)} aria-label="Close preferences" className="p-1 -m-1 hover:opacity-80">
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/90">
              {CONSENT_TEXT.preferencesIntro}
              {showMore && <> {CONSENT_TEXT.preferencesMore}</>}{' '}
              <button type="button" onClick={() => setShowMore((v) => !v)} className="underline font-medium">
                {showMore ? 'Show less' : 'Show more'}
              </button>
            </p>

            <ul className="mt-5 divide-y divide-white/15 border-y border-white/15">
              {CONSENT_CATEGORIES.map((cat) => {
                const isOpen = expanded === cat.slug;
                const panelId = `cookie-cat-${cat.slug}`;
                return (
                  <li key={cat.slug} className="py-3">
                    <div className="flex items-center justify-between gap-4">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setExpanded(isOpen ? null : cat.slug)}
                        className="flex items-center gap-2 text-left text-sm font-semibold"
                      >
                        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        {cat.name}
                      </button>
                      {cat.slug === 'necessary' ? (
                        <span className="text-xs font-semibold text-[#7fd17f]">{CONSENT_TEXT.alwaysActive}</span>
                      ) : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={choices[cat.slug]}
                          aria-label={cat.name}
                          onClick={() => setChoices((c) => ({ ...c, [cat.slug]: !c[cat.slug] }))}
                          className="relative w-10 h-[22px] rounded-full transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                          style={{ backgroundColor: choices[cat.slug] ? '#1863DC' : '#D0D5D2' }}
                        >
                          <span
                            className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow transition-transform ${choices[cat.slug] ? 'translate-x-[18px]' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 pl-6 text-[13px] leading-relaxed text-white/85">{cat.description}</p>
                    {isOpen && (
                      <div id={panelId} className="mt-3 ml-6 rounded-[2px] bg-white/10 p-3 text-[12px] leading-relaxed">
                        {cat.cookies.length === 0 ? (
                          <p className="text-white/80">{CONSENT_TEXT.noCookies}</p>
                        ) : (
                          <dl className="space-y-3">
                            {cat.cookies.map((c) => (
                              <div key={c.name} className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1">
                                <dt className="font-semibold">Cookie</dt>
                                <dd>{c.name}</dd>
                                <dt className="font-semibold">Duration</dt>
                                <dd>{c.duration}</dd>
                                <dt className="font-semibold">Description</dt>
                                <dd className="text-white/85">{c.description}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="mt-5 flex flex-wrap gap-3 justify-end">
              <button type="button" className={outlineBtn} onClick={() => choose('reject')}>
                {CONSENT_TEXT.rejectAll}
              </button>
              <button type="button" className={outlineBtn} onClick={() => choose('custom')}>
                {CONSENT_TEXT.savePreferences}
              </button>
              <button type="button" className={solidBtn} style={{ backgroundColor: ORANGE, borderColor: ORANGE }} onClick={() => choose('all')}>
                {CONSENT_TEXT.acceptAll}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 lg:pr-14 py-5 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
        <button
          type="button"
          onClick={() => (consent.action === 'yes' ? close() : choose('close'))}
          aria-label="Close"
          className="absolute right-3 top-3 p-1.5 hover:opacity-80"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="flex-1 pr-8 lg:pr-0">
          <h2 className="text-base font-bold">{CONSENT_TEXT.bannerTitle}</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-white/90">
            {CONSENT_TEXT.bannerText}{' '}
            <a href={COOKIE_POLICY_URL} target="_blank" rel="noopener noreferrer" className="underline font-medium">
              Cookie Policy
            </a>
            {' · '}
            <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className="underline font-medium">
              Privacy Policy
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            className={`${outlineBtn} inline-flex items-center gap-1.5`}
            aria-expanded={prefsOpen}
            onClick={() => (prefsOpen ? setPrefsOpen(false) : openPreferences())}
          >
            {CONSENT_TEXT.customize}
            <ChevronDown className={`w-4 h-4 transition-transform ${prefsOpen ? 'rotate-180' : ''}`} />
          </button>
          <button type="button" className={outlineBtn} onClick={() => choose('reject')}>
            {CONSENT_TEXT.rejectAll}
          </button>
          <button type="button" className={solidBtn} style={{ backgroundColor: ORANGE, borderColor: ORANGE }} onClick={() => choose('all')}>
            {CONSENT_TEXT.acceptAll}
          </button>
        </div>
      </div>
    </section>
  );
}

/** "Cookie Settings" link (footer): reopens the preference centre. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => document.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT))}>
      Cookie Settings
    </button>
  );
}

function CookieIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="white" strokeWidth="1.6" aria-hidden="true">
      <path d="M21 12.3A9 9 0 1 1 11.7 3a3 3 0 0 0 3.8 3.8 3 3 0 0 0 3.7 3.7 3 3 0 0 0 1.8 1.8Z" />
      <circle cx="8.5" cy="9.5" r="1" fill="white" />
      <circle cx="9" cy="15" r="1" fill="white" />
      <circle cx="14.5" cy="15.5" r="1" fill="white" />
      <circle cx="12.5" cy="11.5" r="0.6" fill="white" />
    </svg>
  );
}
