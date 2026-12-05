/**
 * How companies reach the CareerGrid team. Plans and company listings are set up by the
 * team (money is handled off the platform), so every "get a plan" path ends here.
 * Change the address in one place.
 */
export const CONTACT_EMAIL = 'hello@careergrid.com';

/** A mailto: link with a ready-made subject and body. */
export function contactHref(opts: { plan?: string; company?: string; topic?: 'plan' | 'listing' | 'change' } = {}): string {
  const topic = opts.topic ?? 'plan';
  const subject =
    topic === 'listing'
      ? 'List our company on CareerGrid'
      : topic === 'change'
        ? `Change our CareerGrid plan${opts.company ? ` (${opts.company})` : ''}`
        : `CareerGrid ${opts.plan ? `${opts.plan} ` : ''}plan${opts.company ? ` for ${opts.company}` : ''}`;
  const body = [
    'Hi CareerGrid team,',
    '',
    topic === 'change'
      ? `We'd like to change our plan${opts.plan ? ` to ${opts.plan}` : ''}.`
      : `We'd like to get ${opts.company ?? 'our company'} set up on CareerGrid${opts.plan ? ` on the ${opts.plan} plan` : ''}.`,
    '',
    'Company name:',
    'Administrator (name and work email):',
    'Number of recruiters:',
    '',
    'Thanks',
  ].join('\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
