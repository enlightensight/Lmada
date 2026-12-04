/**
 * Privacy and cookie settings of the CDMO site, aligned with the main Lambda website (www.lambda-cro.com).
 *
 * The main site uses the CookieYes WordPress plugin: a "classic" bottom bar, a pushdown preference centre,
 * GDPR rules (every category except "Necessary" is off until the visitor opts in) and the consent cookie
 * `cookieyes-consent`. The CDMO site runs in a sub-folder of the same domain (/CDMOtest), so it reads and
 * writes that same cookie: a choice made on either site applies to both. Wording and categories below are
 * copied from the main site's banner; the cookie lists name only the cookies this site itself sets.
 */

export const PRIVACY_POLICY_URL = 'https://www.lambda-cro.com/privacy-policy/';
export const COOKIE_POLICY_URL = 'https://www.lambda-cro.com/cookie-policy/';
export const DSR_FORM_URL = 'https://www.lambda-cro.com/wp-content/uploads/2023/12/Data-Subject-Rights-Request-Form.pdf';

/** Name, lifetime and attributes of the consent cookie, as the CookieYes plugin writes it. */
export const CONSENT_COOKIE = 'cookieyes-consent';
export const CONSENT_DAYS = 365;

export type ConsentCategory = 'necessary' | 'functional' | 'analytics' | 'performance' | 'advertisement';

export interface CookieInfo {
  name: string;
  duration: string;
  description: string;
  /** Cookie names removed when the visitor rejects or withdraws this category ("_ga_*" = prefix) */
  clear?: string[];
}

export interface CategoryInfo {
  slug: ConsentCategory;
  name: string;
  description: string;
  cookies: CookieInfo[];
}

export const CONSENT_TEXT = {
  bannerTitle: 'We value your privacy',
  bannerText:
    'This website uses cookies to ensure you get the best experience on our website. By clicking “Accept All Cookies”, you agree to storing cookies on your device to enhance site navigation, analyze site usage, and assist in our marketing efforts.',
  customize: 'Customize',
  rejectAll: 'Reject All',
  acceptAll: 'Accept All',
  savePreferences: 'Save My Preferences',
  preferencesTitle: 'Customize Consent Preferences',
  preferencesIntro:
    'We use cookies to help you navigate efficiently and perform certain functions. You will find detailed information about all cookies under each consent category below.',
  preferencesMore:
    'The cookies that are categorized as "Necessary" are stored on your browser as they are essential for enabling the basic functionalities of the site. We also use third-party cookies that help us analyze how you use this website, store your preferences, and provide the content and advertisements that are relevant to you. These cookies will only be stored in your browser with your prior consent. You can choose to enable or disable some or all of these cookies but disabling some of them may affect your browsing experience.',
  alwaysActive: 'Always Active',
  noCookies: 'No cookies to display.',
  revisit: 'Consent Preferences',
};

export const CONSENT_CATEGORIES: CategoryInfo[] = [
  {
    slug: 'necessary',
    name: 'Necessary',
    description:
      'Necessary cookies are required to enable the basic features of this site, such as providing secure log-in or adjusting your consent preferences. These cookies do not store any personally identifiable data.',
    cookies: [
      {
        name: 'cookieyes-consent',
        duration: '1 year',
        description:
          "Remembers users' consent preferences so that their preferences are respected on subsequent visits to this site (shared with the main Lambda website). It does not collect or store any personal information about the site visitors.",
      },
      {
        name: 'lambda_admin_session',
        duration: '12 hours',
        description: 'Set only when a site editor signs in to the content admin; keeps that editor signed in.',
      },
    ],
  },
  {
    slug: 'functional',
    name: 'Functional',
    description:
      'Functional cookies help perform certain functionalities like sharing the content of the website on social media platforms, collecting feedback, and other third-party features.',
    cookies: [],
  },
  {
    slug: 'analytics',
    name: 'Analytics',
    description:
      'Analytical cookies are used to understand how visitors interact with the website. These cookies help provide information on metrics such as the number of visitors, bounce rate, traffic source, etc.',
    cookies: [
      {
        name: '_ga, _gid, _gat',
        duration: '2 years / 1 day / 1 minute',
        description:
          'Set by Google Analytics on the facility virtual tour pages, only after consent to Analytics, to count visits and see how the tour is used.',
        clear: ['_ga', '_gid', '_gat', '_ga_*'],
      },
    ],
  },
  {
    slug: 'performance',
    name: 'Performance',
    description:
      'Performance cookies are used to understand and analyze the key performance indexes of the website which helps in delivering a better user experience for the visitors.',
    cookies: [],
  },
  {
    slug: 'advertisement',
    name: 'Advertisement',
    description:
      'Advertisement cookies are used to provide visitors with customized advertisements based on the pages you visited previously and to analyze the effectiveness of the ad campaigns.',
    cookies: [],
  },
];

/** Privacy wording of the website forms (contact form; the notice itself is in src/app/contact/page.tsx, with links). */
export const FORM_PRIVACY_TEXT = {
  privacyConsentError: 'Please accept the Privacy Policy to send your inquiry.',
  marketingConsent: 'By selecting this box, I consent to receive communications and information from Lambda by email.',
};
