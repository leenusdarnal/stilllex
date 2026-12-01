import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Handle } from '@sveltejs/kit/hooks';

type TeamMember = {
  user_id: string;
  email: string;
  display_name: string | null;
  role: 'owner' | 'administrator' | 'editor' | 'reader';
};

type AccessKeySet = {
  issuer: string;
  keys: ReturnType<typeof createRemoteJWKSet>;
};

let accessKeySet: AccessKeySet | undefined;

const getAccessKeySet = (teamDomain: string) => {
  const hostname = teamDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const issuer = `https://${hostname}`;

  if (!accessKeySet || accessKeySet.issuer !== issuer) {
    accessKeySet = {
      issuer,
      keys: createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))
    };
  }

  return accessKeySet;
};

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.user = null;

  const teamDomain = event.platform?.env?.ACCESS_TEAM_DOMAIN?.trim();
  const audience = event.platform?.env?.ACCESS_AUD?.trim();
  const token = event.request.headers.get('cf-access-jwt-assertion');

  if (!teamDomain || !audience || !token) {
    if (event.url.pathname.startsWith('/api/')) {
      return new Response('Authentication required.', { status: 401 });
    }
    return resolve(event);
  }

  let email = '';
  try {
    const { issuer, keys } = getAccessKeySet(teamDomain);
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      audience
    });
    email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  } catch {
    return new Response('Unable to verify your Cloudflare Access session.', { status: 401 });
  }

  if (!email) {
    return new Response('Access identity has no email claim.', { status: 403 });
  }

  const db = event.platform?.env?.DB;
  if (!db) {
    return new Response('StillLex database is unavailable.', { status: 503 });
  }

  let member: TeamMember | undefined;
  try {
    const result = await db
      .prepare(
        'SELECT user_id, email, display_name, role FROM team_members WHERE email = ? AND is_active = 1 LIMIT 1'
      )
      .bind(email)
      .all();
    member = result.results[0] as TeamMember | undefined;
  } catch {
    return new Response('StillLex membership service is unavailable.', { status: 503 });
  }

  if (!member) {
    return new Response('Your account is not authorised for this StillLex workspace.', {
      status: 403
    });
  }

  event.locals.user = {
    id: member.user_id,
    email: member.email,
    displayName: member.display_name,
    role: member.role
  };

  return resolve(event);
};
