# Cloudflare Access setup (free-plan target)

StillLex uses Cloudflare Access as the identity gate and a D1 team-member allowlist as the application authorisation check. The application validates the Access JWT signature, issuer and audience before looking up the signed-in email in `team_members`.

## Cost boundary

- Select **Zero Trust Free** only. Do not select a paid plan, add-on or paid identity service.
- Cloudflare's Zero Trust onboarding documentation says the Free plan may still request payment details during setup, while stating that the Free plan is not charged. If the dashboard requires payment details that the project owner is not comfortable providing, stop and do not continue. Do not use a paid alternative.
- Cloudflare documents Access protection for a Worker, including its `workers.dev` hostname. A purchased custom domain is not required.
- Free-plan user limits and product terms can change; verify the current dashboard terms before enabling.

References:

- [Protect a Worker with Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Workers.dev access controls](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- [Create a Zero Trust organisation](https://developers.cloudflare.com/learning-paths/clientless-access/initial-setup/create-zero-trust-org/)

## Dashboard configuration

1. In Cloudflare, open **Zero Trust** and choose the Free plan only.
2. If onboarding requests a payment method and you do not wish to provide one, stop. No paid subscription is authorised for StillLex.
3. Open **Workers & Pages**, select the StillLex Worker, and enable **Protect this Worker with Cloudflare Access**.
4. Protect production traffic. Protect preview deployments too if they will be used; do not share unprotected preview URLs.
5. Create an allow policy for the exact team email addresses. Do not use an `Everyone` policy.
6. In the Access application settings, copy the team domain and the application's AUD (Audience) tag.

## Worker variables

Set these Worker environment variables in the Cloudflare dashboard:

- `ACCESS_TEAM_DOMAIN`: the team domain, for example `your-team.cloudflareaccess.com` (without a path).
- `ACCESS_AUD`: the Access application's AUD tag.

Do not place API tokens or other credentials in the repository. These two values are configuration identifiers, not user passwords.

## Application allowlist

Cloudflare Access decides who can complete identity authentication. StillLex separately checks `team_members` and grants application roles. An Access-authenticated person who is not in this table receives HTTP 403.

After Access is configured, add the initial owner through an authenticated administrative workflow or a controlled D1 operation. Example only; replace placeholders with the approved values:

```sql
INSERT INTO team_members (user_id, email, display_name, role)
VALUES ('owner-001', 'owner@example.gov.in', 'Workspace Owner', 'owner');
```

Never use public self-registration. Only the owner/administrator should add or deactivate members. Keep the Access email allowlist and D1 team-member allowlist aligned.

## Verification checklist

- [ ] Worker-level Access is enabled on the production Worker.
- [ ] Only approved email addresses can pass the Access policy.
- [ ] `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are configured on the Worker.
- [ ] A signed-in but non-allowlisted email receives HTTP 403.
- [ ] An allowlisted active member receives the role stored in D1.
- [ ] Missing or invalid JWTs cannot access `/api/*`.
- [ ] No preview or alternate hostname bypasses the Access policy.
- [ ] No paid plan, paid add-on or billing commitment was enabled.
