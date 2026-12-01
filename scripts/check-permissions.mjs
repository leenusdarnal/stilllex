import assert from 'node:assert/strict';
import {
  canChangeLegalStatus,
  canEditCatalogue,
  canManageTeam,
  canSetVersionStatus,
  canVerifySources
} from '../src/lib/server/permissions.ts';

const roles = ['owner', 'administrator', 'editor', 'reader'];

for (const role of roles) {
  const canEdit = ['owner', 'administrator', 'editor'].includes(role);
  const canReview = ['owner', 'administrator'].includes(role);
  assert.equal(canEditCatalogue(role), canEdit, `${role}: catalogue editing`);
  assert.equal(canVerifySources(role), canReview, `${role}: source verification`);
  assert.equal(canChangeLegalStatus(role), canReview, `${role}: legal status`);
  assert.equal(canManageTeam(role), role === 'owner', `${role}: team management`);
  assert.equal(
    canSetVersionStatus(role, 'unverified'),
    true,
    `${role}: may save an unverified version`
  );
  for (const status of ['current', 'superseded', 'historical']) {
    assert.equal(
      canSetVersionStatus(role, status),
      canReview,
      `${role}: may not assign ${status} version status without reviewer rights`
    );
  }
}

assert.equal(canSetVersionStatus('editor', 'draft'), false);
assert.equal(canSetVersionStatus('reader', 'draft'), false);
console.log('Validated authorization matrix for all four StillLex roles.');
