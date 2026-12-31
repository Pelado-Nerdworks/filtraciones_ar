/**
 * The «Estado de verificación» filter of the listing.
 *
 * The reader picks a group, not a raw state: the five options have to cover
 * every state the register can hold, exactly once, and the rows have to carry
 * the group the server computed so the client script never needs the mapping.
 * What is asserted against the register is that the groups partition it: every
 * case lands in one, and the parts add up to the whole. A case that lands in
 * none breaks the build instead of shipping a listing that hides cases. The
 * census itself is not frozen here: the register the site is built from comes
 * from the panel, and a number written down in a test would only say when it
 * was written.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { INCIDENTS } from '../src/data/incidents.ts';
import {
  isVerificationGroup,
  VERIFICATION_GROUPS,
  VERIFICATION_ORDER,
  verificationGroupOf,
  type VerificationGroup,
} from '../src/lib/taxonomy.ts';

describe('verification groups', () => {
  it('covers every verification state exactly once', () => {
    const grouped = VERIFICATION_GROUPS.flatMap((group) => [...group.states]);
    assert.equal(grouped.length, new Set(grouped).size);
    assert.deepEqual([...grouped].sort(), [...VERIFICATION_ORDER].sort());
  });

  it('maps each state to its group', () => {
    assert.equal(verificationGroupOf('org-confirmed'), 'confirmados');
    assert.equal(verificationGroupOf('verified'), 'confirmados');
    assert.equal(verificationGroupOf('in-review'), 'en-verificacion');
    assert.equal(verificationGroupOf('reported'), 'sin-confirmar');
    assert.equal(verificationGroupOf('unconfirmed'), 'sin-confirmar');
    assert.equal(verificationGroupOf('denied'), 'desmentidos');
  });

  it('recognises only the four group values', () => {
    for (const group of VERIFICATION_GROUPS) {
      assert.ok(isVerificationGroup(group.value));
    }
    assert.equal(isVerificationGroup('todos'), false);
    assert.equal(isVerificationGroup(''), false);
    assert.equal(isVerificationGroup('r3'), false);
  });

  it('splits the published register the way the filter promises', () => {
    // Counting would prove nothing: adding one group per record returns the
    // size of the register even when a state landed in the wrong group. What
    // is checked is that every state a group declares comes back as that
    // group, and that every state in the register is declared exactly once.
    const declared = new Map<string, VerificationGroup>();
    for (const group of VERIFICATION_GROUPS) {
      for (const state of group.states) {
        assert.equal(declared.has(state), false, state);
        declared.set(state, group.value);
        assert.equal(verificationGroupOf(state), group.value, state);
      }
    }
    assert.ok(INCIDENTS.length > 0, 'el registro no puede estar vacío');
    for (const incident of INCIDENTS) {
      const group = verificationGroupOf(incident.verification);
      assert.ok(isVerificationGroup(group), `${incident.verification} → ${group}`);
      assert.equal(declared.get(incident.verification), group, incident.id);
    }
  });
});

describe('the listing markup the filter reads', () => {
  const table = readFileSync('src/components/IncidentTable.astro', 'utf8');
  const bar = readFileSync('src/components/FilterBar.astro', 'utf8');

  it('stamps the group on every row', () => {
    assert.match(table, /data-estado=\{verificationGroupOf\(incident\.verification\)\}/);
  });

  it('offers the five choices, with «Todos» selected', () => {
    assert.match(bar, /<label for="filtro-estado">Estado de verificación<\/label>/);
    assert.match(bar, /name="estado"[^>]*data-filter-state/);
    assert.match(bar, /<option value="" selected>Todos<\/option>/);
    assert.match(bar, /VERIFICATION_GROUPS\.map/);
  });

  it('names the new filter in the empty state', () => {
    assert.match(table, /otro estado de verificación/);
  });
});

describe('the client script', () => {
  const script = readFileSync('src/scripts/home-filters.ts', 'utf8');

  it('filters, shares and restores the state through the URL', () => {
    assert.match(script, /params\.get\('estado'\)/);
    assert.match(script, /row\.dataset\['estado'\] === state\.state/);
    assert.match(script, /\bestado\b/);
  });

  it('keeps a document number out of the URL and of the ficha links', () => {
    assert.match(
      script,
      /if \(state\.org !== '' && !looksLikeIdNumber\(state\.org\)\) params\.set\('org'/,
    );
    assert.match(script, /\['org', looksLikeIdNumber\(state\.org\) \? '' : state\.org\]/);
  });

  it('says why the risk column is empty when the reader filters denials', () => {
    assert.match(script, /state\.state === 'desmentidos'/);
    assert.match(script, /el riesgo es potencial y se explica en la ficha/);
  });
});

describe('the filter bar on a phone', () => {
  const css = readFileSync('src/styles/global.css', 'utf8');

  it('gives the longest option room on a desktop', () => {
    assert.match(css, /#filtro-estado \{\s*min-width: 178px;/);
  });

  it('grows the controls to a comfortable touch target', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 480px)'));
    assert.match(narrow, /\.filtro select \{[^}]*height: 44px/);
  });
});
