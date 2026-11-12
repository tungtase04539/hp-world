import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { loadSupabase } from '../src/api/supabase.js';

const invalidMessage = 'Invalid Supabase identity configuration';

function sanitizedError(run, privateValues) {
  let error;
  try { run(); } catch (caught) { error = caught; }
  assert.ok(error instanceof Error, 'invalid configuration must throw an Error');
  const surfaces = [
    error.message,
    error.stack,
    JSON.stringify(error),
    JSON.stringify(error, Object.getOwnPropertyNames(error)),
    inspect(Object.getOwnPropertyDescriptors(error), { showHidden: true, depth: 8 }),
    inspect({ cause: error.cause, input: error.input }, { showHidden: true, depth: 8 }),
  ];
  for (const surface of surfaces) {
    for (const value of privateValues) {
      assert.equal(String(surface).includes(value), false,
        'configuration errors must redact upstream contents and the config path');
    }
  }
  for (const property of ['cause', 'input', 'path']) {
    assert.equal(Object.hasOwn(error, property), false);
  }
  assert.equal(error.message, invalidMessage);
  return error;
}

test('NX308: injected file read errors cannot disclose contents or the configured path', () => {
  const sentinel = 'nx308_fixture_secret_sentinel';
  const path = 'nx308-fixtures/private-identity.json';
  const upstream = Object.assign(new Error(sentinel), {
    path, input: sentinel, cause: { input: sentinel, path },
  });
  const files = {
    existsSync: candidate => { assert.equal(candidate, path); return true; },
    readFileSync: (candidate, encoding) => {
      assert.equal(candidate, path);
      assert.equal(encoding, 'utf8');
      throw upstream;
    },
  };
  const error = sanitizedError(() => loadSupabase({ SUPABASE_CONFIG_FILE: path }, files),
    [sentinel, path]);
  assert.notEqual(error, upstream);
});

const url = 'https://jenbqabgxlnefxaoxeoc.supabase.co';
const anonKey = 'nx308-fixture-anon-key';
const configPath = 'nx308-fixtures/configured-identity.json';
const noFileAccess = {
  existsSync: () => assert.fail('an environment URL must take precedence over files'),
  readFileSync: () => assert.fail('an environment URL must take precedence over files'),
};
const missingFiles = {
  existsSync: () => false,
  readFileSync: () => assert.fail('a missing file must not be read'),
};

function fileFixture(contents, expectedPath) {
  const calls = [];
  const files = {
    existsSync: path => {
      if (expectedPath !== undefined) assert.equal(path, expectedPath);
      calls.push(['exists', path]);
      return true;
    },
    readFileSync: (path, encoding) => {
      assert.equal(path, calls[0][1]);
      assert.equal(encoding, 'utf8');
      calls.push(['read', path]);
      return contents;
    },
  };
  return { files, calls };
}

test('NX308: existence errors are sanitized for default and explicit file paths', async t => {
  for (const explicit of [false, true]) {
    await t.test(explicit ? 'explicit path' : 'default path', () => {
      const sentinel = 'nx308_exists_secret_sentinel';
      const upstream = Object.assign(new Error(sentinel), { input: sentinel, path: configPath });
      upstream.stack = 'nx308_upstream_stack_sentinel';
      const files = {
        existsSync: () => { throw upstream; },
        readFileSync: () => assert.fail('existence failure must stop file access'),
      };
      const env = explicit ? { SUPABASE_CONFIG_FILE: configPath } : {};
      const error = sanitizedError(() => loadSupabase(env, files),
        [sentinel, configPath, upstream.stack]);
      assert.notEqual(error, upstream);
    });
  }
});

test('NX308: file boundaries also sanitize non-Error exceptions', async t => {
  for (const operation of ['existsSync', 'readFileSync']) {
    for (const [kind, upstream] of [
      ['string', 'nx308_thrown_secret_sentinel'],
      ['object', { input: 'nx308_thrown_secret_sentinel', path: configPath }],
    ]) {
      await t.test(operation + ' throwing ' + kind, () => {
        const files = { existsSync: () => true, readFileSync: () => '' };
        files[operation] = () => { throw upstream; };
        sanitizedError(() => loadSupabase({ SUPABASE_CONFIG_FILE: configPath }, files),
          ['nx308_thrown_secret_sentinel', configPath]);
      });
    }
  }
});

test('NX308: malformed JSON cannot disclose config fragments or keys', async t => {
  const sentinel = 'nx308_json_secret_sentinel';
  const contents = [
    sentinel,
    JSON.stringify({ url, anonKey: sentinel }) + ' ' + sentinel,
    '{"anonKey":"' + sentinel + '","url":',
    '',
  ];
  for (const [index, text] of contents.entries()) {
    await t.test('malformed document ' + index, () => {
      const { files } = fileFixture(text, configPath);
      sanitizedError(() => loadSupabase({ SUPABASE_CONFIG_FILE: configPath }, files),
        [sentinel, configPath]);
    });
  }
});

test('NX308: malformed URLs cannot disclose parser input or the anon key', async t => {
  const sentinel = 'nx308_url_secret_sentinel';
  for (const source of ['env', 'file']) {
    await t.test(source, () => {
      const config = { url: 'https://[' + sentinel, anonKey };
      const env = source === 'env'
        ? { SUPABASE_URL: config.url, SUPABASE_ANON_KEY: anonKey }
        : { SUPABASE_CONFIG_FILE: configPath };
      const files = source === 'env' ? noFileAccess : fileFixture(JSON.stringify(config), configPath).files;
      sanitizedError(() => loadSupabase(env, files), [sentinel, config.url, anonKey, configPath]);
    });
  }
});

test('NX308: existing files must contain a complete configuration object', async t => {
  const configs = [
    null, [], [{ url, anonKey }], 'nx308_shape_secret_sentinel', 42, false,
    {}, { url }, { anonKey }, { url: '', anonKey },
  ];
  for (const [index, config] of configs.entries()) {
    await t.test('invalid file shape ' + index, () => {
      const { files } = fileFixture(JSON.stringify(config));
      sanitizedError(() => loadSupabase({}, files), [anonKey, 'nx308_shape_secret_sentinel']);
    });
  }
});

test('NX308: selected environment URLs require an anon key', () => {
  sanitizedError(() => loadSupabase({ SUPABASE_URL: url }, noFileAccess), [url]);
});

test('NX308: URL fields reject non-string types in both sources', async t => {
  for (const [index, value] of [null, false, true, 0, 42, [], [url], {}].entries()) {
    for (const source of ['env', 'file']) {
      await t.test(source + ' URL type ' + index, () => {
        const env = source === 'env' ? { SUPABASE_URL: value, SUPABASE_ANON_KEY: anonKey } : {};
        const files = source === 'env' ? missingFiles : fileFixture(JSON.stringify({ url: value, anonKey })).files;
        sanitizedError(() => loadSupabase(env, files), [anonKey, url]);
      });
    }
  }
});

test('NX308: anon keys reject non-string, empty and blank values in both sources', async t => {
  const invalidKeys = [undefined, null, false, true, 0, 42, [], [anonKey], {}, '', ' \t\r\n '];
  for (const [index, value] of invalidKeys.entries()) {
    for (const source of ['env', 'file']) {
      await t.test(source + ' key type ' + index, () => {
        const env = source === 'env' ? { SUPABASE_URL: url, SUPABASE_ANON_KEY: value } : {};
        const files = source === 'env' ? noFileAccess : fileFixture(JSON.stringify({ url, anonKey: value })).files;
        sanitizedError(() => loadSupabase(env, files), [anonKey, url]);
      });
    }
  }
});

test('NX308: coercible objects are rejected without calling conversion hooks', async t => {
  for (const field of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
    await t.test(field, () => {
      let conversions = 0;
      const value = {
        [Symbol.toPrimitive]() { conversions++; throw new Error('nx308_coercion_secret_sentinel'); },
        toString() { conversions++; return field === 'SUPABASE_URL' ? url : anonKey; },
      };
      const env = { SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey, [field]: value };
      sanitizedError(() => loadSupabase(env, noFileAccess), ['nx308_coercion_secret_sentinel', anonKey]);
      assert.equal(conversions, 0);
    });
    await t.test(field + ' boxed string', () => {
      const value = new String(field === 'SUPABASE_URL' ? url : anonKey);
      sanitizedError(() => loadSupabase({ SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey, [field]: value },
        noFileAccess), [anonKey]);
    });
  }
});

test('NX308: exceptions from injected environment accessors are sanitized', () => {
  const env = { get SUPABASE_URL() { throw new Error('nx308_accessor_secret_sentinel'); } };
  sanitizedError(() => loadSupabase(env, noFileAccess), ['nx308_accessor_secret_sentinel']);
});

test('NX308: only canonical HTTPS root URLs are accepted', async t => {
  const host = new URL(url).hostname;
  const invalidURLs = [
    ['userinfo', 'https://nx308_user_secret@' + host],
    ['password', 'https://user:nx308_password_secret@' + host],
    ['password without username', 'https://:nx308_password_secret@' + host],
    ['empty userinfo', 'https://@' + host],
    ['nondefault port', url + ':8443'],
    ['HTTP scheme', 'http://' + host],
    ['relative URL', '//' + host],
    ['path', url + '/auth/v1'],
    ['double slash path', url + '//'],
    ['dot path', url + '/.'],
    ['normalized parent path', url + '/auth/..'],
    ['encoded dot path', url + '/%2e/'],
    ['query', url + '?nx308_query_secret'],
    ['empty query', url + '?'],
    ['fragment', url + '#nx308_fragment_secret'],
    ['empty fragment', url + '#'],
    ['leading space', ' ' + url],
    ['trailing space', url + ' '],
    ['embedded newline', 'https://\n' + host],
    ['backslash path', url + '\\'],
    ['extra authority slash', 'https:///' + host],
    ['noncanonical scheme', 'HTTPS://' + host],
    ['noncanonical hostname', 'https://' + host.toUpperCase()],
    ['encoded hostname', 'https://%6a' + host.slice(1)],
  ];
  for (const [name, value] of invalidURLs) {
    for (const source of ['env', 'file']) {
      await t.test(source + ': ' + name, () => {
        const env = source === 'env' ? { SUPABASE_URL: value, SUPABASE_ANON_KEY: anonKey } : {};
        const files = source === 'env' ? noFileAccess : fileFixture(JSON.stringify({ url: value, anonKey })).files;
        sanitizedError(() => loadSupabase(env, files),
          [value, anonKey, 'nx308_user_secret', 'nx308_password_secret', 'nx308_query_secret', 'nx308_fragment_secret']);
      });
    }
  }
});

test('NX308: well-formed other projects preserve the D9 error without echoing inputs', async t => {
  const other = 'https://nx308-other-project.supabase.co';
  for (const source of ['env', 'file']) {
    await t.test(source, () => {
      const env = source === 'env' ? { SUPABASE_URL: other, SUPABASE_ANON_KEY: anonKey } : {};
      const files = source === 'env' ? noFileAccess : fileFixture(JSON.stringify({ url: other, anonKey })).files;
      assert.throws(() => loadSupabase(env, files), error => {
        assert.equal(error.message, 'Unexpected Phocang identity project');
        const surface = inspect(error, { showHidden: true, depth: 8 });
        for (const value of [other, anonKey]) assert.equal(surface.includes(value), false);
        assert.equal(Object.hasOwn(error, 'cause'), false);
        assert.equal(Object.hasOwn(error, 'input'), false);
        return true;
      });
    });
  }
});

test('NX308: environment root URLs normalize the slash and default port', async t => {
  for (const suffix of ['', '/', ':443', ':443/']) {
    await t.test('root suffix ' + JSON.stringify(suffix), () => {
      assert.deepEqual(loadSupabase({ SUPABASE_URL: url + suffix, SUPABASE_ANON_KEY: anonKey }, noFileAccess),
        { url, anonKey });
    });
  }
});

test('NX308: file configuration keeps the D14 layout and ignores unrelated storage fields', async t => {
  for (const explicit of [false, true]) {
    await t.test(explicit ? 'explicit path' : 'default path', () => {
      const config = { url: url + '/', anonKey, storage: { bucket: 'fixture-private' }, region: 'fixture-region', siteKey: 'fixture-site' };
      const { files, calls } = fileFixture(JSON.stringify(config), explicit ? configPath : undefined);
      const env = explicit ? { SUPABASE_CONFIG_FILE: configPath } : {};
      assert.deepEqual(loadSupabase(env, files), { url, anonKey });
      assert.deepEqual(calls.map(call => call[0]), ['exists', 'read']);
    });
  }
});

test('NX308: nonempty string keys are returned unchanged', () => {
  const key = '  nx308 fixture key  ';
  assert.deepEqual(loadSupabase({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key }, noFileAccess), { url, anonKey: key });
});

test('NX308: an environment URL selects its own pair before any file access', () => {
  let fileAccesses = 0;
  const files = {
    existsSync: () => { fileAccesses++; return true; },
    readFileSync: () => { fileAccesses++; return JSON.stringify({ url, anonKey: 'file-fallback-fixture' }); },
  };
  assert.deepEqual(loadSupabase({ SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey, SUPABASE_CONFIG_FILE: configPath },
    files), { url, anonKey });
  assert.equal(fileAccesses, 0);
  sanitizedError(() => loadSupabase({ SUPABASE_URL: url, SUPABASE_CONFIG_FILE: configPath }, files), [url, configPath]);
  assert.equal(fileAccesses, 0);
});

test('NX308: a selected file replaces the environment pair instead of merging keys', () => {
  const { files } = fileFixture(JSON.stringify({ url, anonKey }));
  assert.deepEqual(loadSupabase({ SUPABASE_ANON_KEY: 'ignored-env-fixture' }, files), { url, anonKey });
  const incomplete = fileFixture(JSON.stringify({ url })).files;
  sanitizedError(() => loadSupabase({ SUPABASE_ANON_KEY: anonKey }, incomplete), [url, anonKey]);
  const fallback = fileFixture(JSON.stringify({ url, anonKey })).files;
  assert.deepEqual(loadSupabase({ SUPABASE_URL: '', SUPABASE_ANON_KEY: 'ignored-env-fixture' }, fallback), { url, anonKey });
});

test('NX308: a missing default or explicit file with no environment URL stays disabled', async t => {
  const envs = [
    {}, { SUPABASE_CONFIG_FILE: configPath },
    { SUPABASE_ANON_KEY: anonKey },
    { SUPABASE_URL: '', SUPABASE_CONFIG_FILE: configPath },
  ];
  for (const [index, env] of envs.entries()) {
    await t.test('no source ' + index, () => assert.equal(loadSupabase(env, missingFiles), null));
  }
});
