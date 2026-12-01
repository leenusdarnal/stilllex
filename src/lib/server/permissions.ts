export type TeamRole = 'owner' | 'administrator' | 'editor' | 'reader';

const catalogueEditors = new Set<TeamRole>(['owner', 'administrator', 'editor']);
const reviewers = new Set<TeamRole>(['owner', 'administrator']);

/** Roles allowed to create or edit catalogue metadata and legal relationships. */
export const canEditCatalogue = (role: TeamRole): boolean => catalogueEditors.has(role);

/** Only designated reviewers may verify or reject official source records. */
export const canVerifySources = (role: TeamRole): boolean => reviewers.has(role);

/** Legal-status decisions must remain with designated reviewers. */
export const canChangeLegalStatus = (role: TeamRole): boolean => reviewers.has(role);

/** A version may be marked operative or historical only by a designated reviewer. */
export const canSetVersionStatus = (role: TeamRole, status: string): boolean =>
  status === 'unverified' || reviewers.has(role);

/** Team membership and access-control changes are owner-only. */
export const canManageTeam = (role: TeamRole): boolean => role === 'owner';
