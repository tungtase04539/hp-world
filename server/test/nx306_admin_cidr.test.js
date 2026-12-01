import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCidr, ipInCidrs, installAdminEdgeGuard } from '../src/api/admin_edge_guard.js';

test('NX306 rejects trailing CIDR fields and empty masks', () => {
  assert.throws(() => parseCidr('10.x.x.x/24/trailing'), /bad CIDR/);
  assert.throws(() => parseCidr('10.x.x.x/'), /bad CIDR/);
  assert.throws(() => parseCidr('10.0.0.0/24/trailing'), /bad CIDR/);
  assert.throws(() => parseCidr('10.0.0.0/'), /bad CIDR/);
});

const addressText = (n) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join('.');
const boundaryAddresses = [
  0, 1, 167772161, 2130706431, 2130706432, 2147483646, 2147483647,
  2147483648, 2147483649, 4278190079, 4278190080, 4294967294, 4294967295,
];

for (let bits = 0; bits <= 32; bits++) {
  test(`NX306 /${bits} has unsigned arithmetic and exact subnet boundaries`, () => {
    const width = 2 ** (32 - bits);
    const mask = 2 ** 32 - width;
    for (const address of boundaryAddresses) {
      // Independent arithmetic oracle: no signed bitwise operations.
      const net = Math.floor(address / width) * width;
      const last = net + width - 1;
      const text = `${addressText(address)}/${bits}`;
      const cidr = parseCidr(text);
      assert.deepEqual(cidr, { net, mask, text });
      for (const peer of [net, address, last]) {
        assert.equal(ipInCidrs(addressText(peer), [cidr]), true, `${text}: admits ${addressText(peer)}`);
      }
      for (const peer of [net - 1, last + 1]) {
        if (peer >= 0 && peer < 2 ** 32) {
          assert.equal(ipInCidrs(addressText(peer), [cidr]), false, `${text}: refuses ${addressText(peer)}`);
        }
      }
    }
  });
}

test('NX306 preserves bare addresses, decimal octets and outer whitespace', () => {
  for (const [source, net] of [
    ['0.0.0.0', 0], ['127.255.255.255', 2147483647],
    ['128.0.0.0', 2147483648], ['255.255.255.255', 4294967295],
    ['001.002.003.004', 16909060],
  ]) {
    for (const [left, right] of [['', ''], [' ', '  '], ['\t\r\n', '\n\t'], ['\u00a0', '\u00a0']]) {
      assert.deepEqual(parseCidr(left + source + right), { net, mask: 4294967295, text: source });
    }
  }
  for (const source of ['10.20.30.40/0', '10.20.30.40/24', '10.20.30.40/32', '010.020.030.040/024']) {
    assert.deepEqual(parseCidr(` \t${source}\r\n `), parseCidr(source));
    assert.equal(parseCidr(` \t${source}\r\n `).text, source);
  }
  assert.equal(ipInCidrs(' \t128.0.0.0\n', [parseCidr('128.0.0.0')]), true);
  for (const source of ['::1', '::ffff:10.0.0.1', '256.0.0.1', '10.0.0', 'nope']) {
    assert.equal(ipInCidrs(source, [parseCidr('0.0.0.0/0')]), false);
  }
});

const invalidStrings = [
  '', ' ', '10.0.0.0/', '10.0.0.0//', '10.0.0.0/24/', '10.0.0.0/24/trailing',
  '10.0.0.0//24', '/24', '10.0.0.0/24/0', '10.0.0.0/24junk', '10.0.0.0/24#note',
  '10.0.0.0 /24', '10.0.0.0/ 24', '10.0.0.0/2 4', '10.0.0.0/\t24',
  '10.0.0.0/24\ntrailing', '10.0.\n0.0/24', '10. 0.0.0/24',
  '10.0.0.0/+24', '10.0.0.0/-0', '10.0.0.0/-1', '10.0.0.0/33', '10.0.0.0/999',
  '10.0.0.0/2e1', '10.0.0.0/0e0', '10.0.0.0/2E+1', '10.0.0.0/24.0',
  '10.0.0.0/24.5', '10.0.0.0/.0', '10.0.0.0/0x18', '10.0.0.0/0X20',
  '10.0.0.0/0b1', '10.0.0.0/0o10', '10.0.0.0/NaN', '10.0.0.0/Infinity',
  '10.0.0.0/２４', '10.0.0.0/24\0', '10.0.0.0/24,',
  '256.0.0.0/24', '-1.0.0.0/24', '1.2.3/24', '1.2.3.4.5/24', '0000.0.0.0/24',
  '0x0a.0.0.0/24', '10.x.x.x/24', '::/0', '::ffff:10.0.0.0/24',
];

test('NX306 consumes the entire IPv4 CIDR and accepts only decimal masks', () => {
  for (const source of invalidStrings) {
    assert.throws(() => parseCidr(source), /admin_edge_guard: bad CIDR/, JSON.stringify(source));
  }
});

test('NX306 rejects non-strings without invoking input coercion', () => {
  let coercions = 0;
  const coerce = () => { coercions++; throw new Error('input coercion invoked'); };
  const hostile = { toString: coerce, valueOf: coerce, [Symbol.toPrimitive]: coerce };
  const proxy = new Proxy({}, { get: coerce });
  for (const source of [
    undefined, null, false, true, 0, 32, NaN, 1n, Symbol('cidr'), () => '10.0.0.1',
    {}, Object.create(null), new String('10.0.0.1/24'), ['10.0.0.1/24'], hostile, proxy,
  ]) {
    assert.throws(() => parseCidr(source), /admin_edge_guard: bad CIDR/);
  }
  assert.equal(coercions, 0);
});

test('NX306 bad-CIDR diagnostics are bounded and contain no input control characters', () => {
  for (const suffix of ['\nforged log', '\rforged log', '\tforged log', '\x00', '\x1b[31m', '\x7f', '\x85', '\u2028forged', '\u2029forged', 'x'.repeat(2048), '"\\'.repeat(1024)]) {
    assert.throws(() => parseCidr(`10.0.0.1/24${suffix}junk`), (error) => {
      assert.match(error.message, /admin_edge_guard: bad CIDR/);
      assert.match(error.message, /10\.0\.0\.1\/24/);
      assert.doesNotMatch(error.message, /[\x00-\x1f\x7f-\x9f\u2028\u2029]/);
      assert.ok(error.message.length <= 256);
      return true;
    });
  }
});

function withAdminEnv(deny, allow, run) {
  const keys = ['ADMIN_DENY_CIDRS', 'ADMIN_ALLOW_CIDRS'];
  const previous = keys.map((key) => process.env[key]);
  try {
    for (const [index, value] of [deny, allow].entries()) {
      if (value === undefined) delete process.env[keys[index]];
      else process.env[keys[index]] = value;
    }
    return run();
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
}

function collector(config = {}) {
  const installed = [], info = [], warnings = [], children = [], counters = [], increments = [];
  const log = {
    child(fields) { children.push(fields); return log; },
    info(...args) { info.push(args); },
    warn(...args) { warnings.push(args); },
  };
  const app = {
    config,
    admin: { use(middleware) { installed.push(middleware); } },
    log,
    metrics: { counter(...args) { counters.push(args); return { inc(...values) { increments.push(values); } }; } },
  };
  return { app, installed, info, warnings, children, counters, increments };
}

function request(guard, ip, headers = {}) {
  assert.equal(guard.installed.length, 1);
  const errors = [];
  const handled = guard.installed[0]({ ip, headers, path: '/healthz' }, {
    error(...args) { errors.push(args); },
  });
  return { handled, errors };
}

test('NX306 invalid allow or deny entries install zero middleware at every configuration layer', () => {
  for (const layer of ['options', 'config', 'env']) {
    for (const list of ['allow', 'deny']) {
      // Native environment values cannot contain NUL; options and config cover it.
      for (const invalid of invalidStrings.filter((value) => value.trim() && (layer !== 'env' || !value.includes('\0')))) {
        withAdminEnv(undefined, undefined, () => {
          const guard = collector();
          const opts = {};
          const value = `192.168.0.0/16,${invalid}`;
          if (layer === 'options') opts[`${list}Cidrs`] = value;
          else if (layer === 'config') guard.app.config[`admin${list === 'allow' ? 'Allow' : 'Deny'}Cidrs`] = value;
          else process.env[`ADMIN_${list.toUpperCase()}_CIDRS`] = value;
          assert.throws(() => installAdminEdgeGuard(guard.app, opts), /bad CIDR/, `${layer} ${list}: ${JSON.stringify(value)}`);
          assert.deepEqual(guard.installed, []);
          assert.deepEqual(guard.info, []);
          assert.deepEqual(guard.warnings, []);
          assert.deepEqual(guard.children, []);
          assert.deepEqual(guard.counters, []);
        });
      }
    }
  }
});

test('NX306 list parsing never drops empty, sparse or non-string entries', () => {
  let coercions = 0;
  const hostile = { toString() { coercions++; return '10.0.0.1/'; } };
  const invalidLists = [
    '10.0.0.0/8,', ',10.0.0.0/8', '10.0.0.0/8,,192.168.0.0/16', '10.0.0.0/8, \t ', ',',
    ['10.0.0.0/8', ''], ['10.0.0.0/8', ' \t '], ['10.0.0.0/8', null],
    ['10.0.0.0/8', undefined], new Array(1), ['10.0.0.0/8', , '192.168.0.0/16'],
    ['10.0.0.0/8', ['192.168.0.0/16']], ['10.0.0.0/8', hostile],
    hostile, {}, new String('10.0.0.0/8'), false, 0,
  ];
  withAdminEnv(undefined, undefined, () => {
    for (const list of ['allow', 'deny']) {
      for (const value of invalidLists) {
        for (const layer of ['options', 'config']) {
          const guard = collector();
          const opts = {};
          if (layer === 'options') opts[`${list}Cidrs`] = value;
          else guard.app.config[`admin${list === 'allow' ? 'Allow' : 'Deny'}Cidrs`] = value;
          assert.throws(() => installAdminEdgeGuard(guard.app, opts), /bad CIDR/);
          assert.deepEqual(guard.installed, []);
          assert.deepEqual(guard.info, []);
          assert.deepEqual(guard.children, []);
          assert.deepEqual(guard.counters, []);
        }
      }
    }
  });
  assert.equal(coercions, 0);
});

test('NX306 private allowlists, deny ordering and refusal side effects remain intact', () => {
  withAdminEnv(undefined, undefined, () => {
    const guard = collector();
    const result = installAdminEdgeGuard(guard.app, {
      allowCidrs: ' 10.20.0.0/16 ,172.16.0.0/12,192.168.0.0/16',
      denyCidrs: [' 10.20.5.0/24 '],
    });
    assert.deepEqual(result.allow, ['10.20.0.0/16', '172.16.0.0/12', '192.168.0.0/16'].map(parseCidr));
    assert.deepEqual(result.deny, [parseCidr('10.20.5.0/24')]);
    assert.deepEqual(guard.children, [{ mod: 'admin-edge-guard' }]);
    assert.deepEqual(guard.counters, [['admin_edge_blocked_total', 'Admin requests refused because they came from the tunnel/edge']]);
    assert.deepEqual(guard.info, [['admin edge guard on', {
      deny: ['10.20.5.0/24'], allow: ['10.20.0.0/16', '172.16.0.0/12', '192.168.0.0/16'],
    }]]);
    for (const ip of ['10.20.0.0', '10.20.1.2', '10.20.255.255', '172.16.0.0', '172.31.255.255', '192.168.0.0', '192.168.255.255']) {
      assert.deepEqual(request(guard, ip), { handled: false, errors: [] });
    }
    assert.deepEqual(guard.increments, []);
    assert.deepEqual(guard.warnings, []);
    const refusals = [
      ['10.20.5.7', {}, 'edge_network'],
      ['10.21.0.0', {}, 'not_allowed_source'], ['172.15.255.255', {}, 'not_allowed_source'],
      ['172.32.0.0', {}, 'not_allowed_source'], ['192.169.0.0', {}, 'not_allowed_source'],
      ['203.0.113.9', { 'x-forwarded-for': '10.20.1.2', 'x-real-ip': '10.20.1.2' }, 'not_allowed_source'],
      ['10.20.5.7', { 'cf-ray': 'local-test' }, 'cloudflare_header'],
    ];
    for (const [ip, headers, why] of refusals) {
      assert.deepEqual(request(guard, ip, headers), { handled: true, errors: [[403, 'forbidden']] });
      assert.deepEqual(guard.increments.at(-1), [1, { why }]);
      assert.deepEqual(guard.warnings.at(-1), ['admin request refused (edge guard)', { why, ip, path: '/healthz' }]);
    }
    assert.equal(guard.increments.length, refusals.length);
    assert.equal(guard.warnings.length, refusals.length);
  });
});

test('NX306 every explicit CF header refuses an allowed private peer', () => {
  withAdminEnv(undefined, undefined, () => {
    const guard = collector();
    installAdminEdgeGuard(guard.app, { allowCidrs: ['10.0.0.0/8'] });
    for (const headers of [
      { 'cf-connecting-ip': '10.0.0.2' }, { 'cf-ray': 'local-test' },
      { 'cf-warp-tag-id': 'local-test' }, { 'cf-ipcountry': 'XX' },
      { 'cdn-loop': 'CLOUDFLARE; loops=1' },
    ]) {
      assert.deepEqual(request(guard, '10.0.0.2', headers), { handled: true, errors: [[403, 'forbidden']] });
      assert.deepEqual(guard.increments.at(-1), [1, { why: 'cloudflare_header' }]);
    }
    assert.equal(guard.increments.length, 5);
    assert.deepEqual(request(guard, '10.0.0.2', { 'cdn-loop': 'local' }), { handled: false, errors: [] });
  });
});

test('NX306 options override config, config overrides env, and nullish values fall through', () => {
  withAdminEnv('10.0.0.0/24/trailing', '10.0.0.0/', () => {
    const guard = collector({ adminDenyCidrs: '10.0.0.0/', adminAllowCidrs: '10.0.0.0/24/trailing' });
    const result = installAdminEdgeGuard(guard.app, { denyCidrs: [], allowCidrs: ['10.0.0.2'] });
    assert.deepEqual(result, { deny: [], allow: [parseCidr('10.0.0.2')] });
    assert.deepEqual(request(guard, '10.0.0.2'), { handled: false, errors: [] });
    assert.deepEqual(request(guard, '10.0.0.3'), { handled: true, errors: [[403, 'forbidden']] });
  });
  withAdminEnv('10.0.0.0/', '10.0.0.0/24/trailing', () => {
    const guard = collector({ adminDenyCidrs: '10.0.0.3', adminAllowCidrs: '10.0.0.0/8' });
    assert.deepEqual(installAdminEdgeGuard(guard.app, { denyCidrs: null, allowCidrs: null }), {
      deny: [parseCidr('10.0.0.3')], allow: [parseCidr('10.0.0.0/8')],
    });
    assert.deepEqual(request(guard, '10.0.0.2'), { handled: false, errors: [] });
    assert.deepEqual(request(guard, '10.0.0.3'), { handled: true, errors: [[403, 'forbidden']] });
  });
  withAdminEnv('10.0.0.3', '10.0.0.0/8', () => {
    const guard = collector({ adminDenyCidrs: null, adminAllowCidrs: null });
    assert.deepEqual(installAdminEdgeGuard(guard.app), {
      deny: [parseCidr('10.0.0.3')], allow: [parseCidr('10.0.0.0/8')],
    });
    assert.deepEqual(request(guard, '10.0.0.2'), { handled: false, errors: [] });
    assert.deepEqual(request(guard, '10.0.0.3'), { handled: true, errors: [[403, 'forbidden']] });
  });
  withAdminEnv('10.0.0.0/8', '10.0.0.0/8', () => {
    const guard = collector({ adminDenyCidrs: '10.0.0.0/8', adminAllowCidrs: '10.0.0.0/8' });
    assert.deepEqual(installAdminEdgeGuard(guard.app, { denyCidrs: '', allowCidrs: ' \t ' }), { deny: [], allow: [] });
    assert.deepEqual(request(guard, '203.0.113.9'), { handled: false, errors: [] });
  });
});

test('NX306 invalid options fail instead of falling back to valid config or env', () => {
  withAdminEnv('192.168.0.0/16', '10.0.0.0/8', () => {
    for (const list of ['deny', 'allow']) {
      const guard = collector({ adminDenyCidrs: '192.168.0.0/16', adminAllowCidrs: '10.0.0.0/8' });
      assert.throws(() => installAdminEdgeGuard(guard.app, { [`${list}Cidrs`]: '10.0.0.0/' }), /bad CIDR/);
      assert.deepEqual(guard.installed, []);
      assert.deepEqual(guard.info, []);
    }
  });
});

test('NX306 absent lists and optional logging or metrics retain middleware behavior', () => {
  withAdminEnv(undefined, undefined, () => {
    const guard = collector();
    delete guard.app.config;
    delete guard.app.log;
    delete guard.app.metrics;
    assert.deepEqual(installAdminEdgeGuard(guard.app), { deny: [], allow: [] });
    assert.deepEqual(request(guard, '203.0.113.9'), { handled: false, errors: [] });
    assert.deepEqual(request(guard, '203.0.113.9', { 'cf-ray': 'local-test' }), { handled: true, errors: [[403, 'forbidden']] });
  });
});
