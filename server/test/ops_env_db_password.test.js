// OPS-ENV-DB-PASSWORD-REGEN: ensureEnvFile must never silently regenerate DB_PASSWORD for an existing .env.
// Losing it means Postgres (which keeps the old password in the pgdata volume) rejects both the game and the
// backup job with "password authentication failed". Tests use a temp dir only — never the real server/.env.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureEnvFile, parseEnv, SECRET_KEYS, ALLOW_DB_PASSWORD_REGEN_ENV } from '../src/config.js';

const OTHER_SECRETS = SECRET_KEYS.filter((k) => k !== 'DB_PASSWORD');
const fakeSecret = (k) => `fake-${k}-value`;

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-env-dbpw-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

function writeEnv(file, keys) {
  fs.writeFileSync(file, keys.map((k) => `${k}=${fakeSecret(k)}\n`).join(''), 'utf8');
}

test('fresh dir: .env is generated with every secret and the DB_PASSWORD exception in the header', () => {
  withTempDir((dir) => {
    const f = path.join(dir, '.env');
    const r = ensureEnvFile(f, { env: {} });
    assert.equal(r.created, true);
    assert.deepEqual(r.added, SECRET_KEYS);

    const text = fs.readFileSync(f, 'utf8');
    const vars = parseEnv(text);
    for (const k of SECRET_KEYS) assert.ok(vars[k], `missing ${k}`);

    // The old header told the owner to delete ANY secret line to regenerate it — that is the outage.
    assert.match(text, /TRỪ DB_PASSWORD/);
    assert.match(text, /KHÔNG BAO GIỜ xoá\/đổi sau lần chạy đầu/);

    // A warning comment sits directly above the generated DB_PASSWORD line.
    const lines = text.split(/\r?\n/);
    const i = lines.findIndex((l) => /^DB_PASSWORD=/.test(l));
    assert.ok(i > 0, 'DB_PASSWORD line generated');
    assert.match(lines[i - 1], /DB_PASSWORD/);
    assert.match(lines[i - 1], /KHÔNG BAO GIỜ/);
  });
});

test('existing .env without DB_PASSWORD: refuses, explains the fix, writes nothing', () => {
  withTempDir((dir) => {
    const f = path.join(dir, '.env');
    writeEnv(f, OTHER_SECRETS);
    const before = fs.readFileSync(f, 'utf8');

    assert.throws(
      () => ensureEnvFile(f, { env: {} }),
      (err) => {
        assert.match(err.message, /DB_PASSWORD/);
        assert.match(err.message, /password authentication failed/);
        assert.match(err.message, /ALTER USER hp PASSWORD/);   // how to rotate properly
        assert.match(err.message, new RegExp(ALLOW_DB_PASSWORD_REGEN_ENV));
        return true;
      }
    );

    // No new secret may be appended, and the file must be byte-for-byte unchanged.
    assert.equal(fs.readFileSync(f, 'utf8'), before);
    assert.equal(parseEnv(before).DB_PASSWORD, undefined);
  });
});

test('existing .env missing only JWT_KID: still regenerated as before', () => {
  withTempDir((dir) => {
    const f = path.join(dir, '.env');
    writeEnv(f, SECRET_KEYS.filter((k) => k !== 'JWT_KID'));   // includes DB_PASSWORD
    const oldDbPassword = parseEnv(fs.readFileSync(f, 'utf8')).DB_PASSWORD;

    const r = ensureEnvFile(f, { env: {} });
    assert.equal(r.created, false);
    assert.deepEqual(r.added, ['JWT_KID']);
    const vars = parseEnv(fs.readFileSync(f, 'utf8'));
    assert.ok(vars.JWT_KID);
    assert.equal(vars.DB_PASSWORD, oldDbPassword, 'DB_PASSWORD must never change');
    assert.equal(vars.ADMIN_TOKEN, fakeSecret('ADMIN_TOKEN'));
  });
});

test('existing .env with NONE of the secrets (copied from .env.example): treated as fresh, all generated', () => {
  withTempDir((dir) => {
    const f = path.join(dir, '.env');
    fs.writeFileSync(f, '# example\nJWT_KID=\nDB_PASSWORD=\n', 'utf8');
    const r = ensureEnvFile(f, { env: {} });
    assert.equal(r.created, false);
    assert.deepEqual(r.added, SECRET_KEYS);
    const vars = parseEnv(fs.readFileSync(f, 'utf8'));
    for (const k of SECRET_KEYS) assert.ok(vars[k], `missing ${k}`);
  });
});

test(`explicit ${ALLOW_DB_PASSWORD_REGEN_ENV}=1 allows regenerating DB_PASSWORD (new database only)`, () => {
  withTempDir((dir) => {
    const f = path.join(dir, '.env');
    writeEnv(f, OTHER_SECRETS);
    const r = ensureEnvFile(f, { env: { [ALLOW_DB_PASSWORD_REGEN_ENV]: '1' } });
    assert.deepEqual(r.added, ['DB_PASSWORD']);
    assert.ok(parseEnv(fs.readFileSync(f, 'utf8')).DB_PASSWORD);
  });
});
