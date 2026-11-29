import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicSaveSourceUrl, searchPublicSaves } from '../lib/save-search.mjs';

function githubResponse(value) {
  return Response.json(value);
}

test('searches public GitHub repository metadata with a literal PS5 game title', async () => {
  const result = await searchPublicSaves('  Clair   Obscur: Expedition 33  ', {
    fetchImpl: async (request, options) => {
      const url = new URL(request);
      assert.equal(url.origin, 'https://api.github.com');
      assert.equal(url.pathname, '/search/repositories');
      assert.equal(url.searchParams.get('q'),
        '"Clair Obscur: Expedition 33" PS5 save in:name,description,readme is:public');
      assert.equal(url.searchParams.get('per_page'), '15');
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      assert.equal(new Headers(options.headers).has('authorization'), false);
      assert.ok(options.signal instanceof AbortSignal);
      return githubResponse({
        incomplete_results: true,
        items: [
          { full_name: 'Player1/PS5-Save', description: 'A game save', stargazers_count: 3, private: false,
            html_url: 'https://outside.invalid/archive.zip' },
          { full_name: 'player1/ps5-save', private: false },
          { full_name: 'Player1/private', private: true },
          { full_name: 'Player1/public', description: null, stargazers_count: -1, private: false },
          { full_name: 'Player1/..', private: false },
        ],
      });
    },
  });
  assert.deepEqual(result, {
    incomplete: true,
    items: [
      { repo: 'Player1/PS5-Save', description: 'A game save', stars: 3 },
      { repo: 'Player1/public', description: '', stars: 0 },
    ],
  });
});

test('returns at most 15 results and caps description length', async () => {
  const result = await searchPublicSaves('龍が如く8', {
    fetchImpl: async () => githubResponse({
      incomplete_results: false,
      items: Array.from({ length: 25 }, (_, index) => ({
        full_name: `player/ps5-save-${index}`,
        private: false,
        description: `PS5\n\u202Esave ${'a'.repeat(350)}`,
      })),
    }),
  });
  assert.equal(result.items.length, 15);
  assert.ok(result.items[0].description.startsWith('PS5 save '));
  assert.equal(result.items[0].description.length, 280);
});

test('rejects invalid titles before any network request', async () => {
  const fetchImpl = () => assert.fail('Invalid input reached the network');
  for (const query of [undefined, '', '    ', 'x'.repeat(97), 'game\nname', 'file:///saves', 'game" OR repo:user/other']) {
    await assert.rejects(searchPublicSaves(query, { fetchImpl }), { code: 'INVALID_SEARCH_QUERY' });
  }
});

test('builds source URLs from a game title or a validated GitHub repository slug', () => {
  assert.equal(publicSaveSourceUrl('repo', 'My-Player/Save_Archive.v1'), 'https://github.com/My-Player/Save_Archive.v1');
  assert.equal(publicSaveSourceUrl('releases', 'My-Player/Save_Archive.v1'),
    'https://github.com/My-Player/Save_Archive.v1/releases');
  const web = new URL(publicSaveSourceUrl('web', 'Assassin’s Creed & Friends'));
  assert.equal(web.origin, 'https://duckduckgo.com');
  assert.equal(web.searchParams.get('q'), '"Assassin’s Creed & Friends" PS5 save file');
  for (const invalid of ['https://github.com/player/save', 'player/../else', 'a/b%2f..', 'a/b#readme', 'a/b?x', 'a/b\n']) {
    assert.throws(() => publicSaveSourceUrl('repo', invalid), { code: 'INVALID_SEARCH_SOURCE' });
  }
  assert.throws(() => publicSaveSourceUrl('custom', 'host'), { code: 'INVALID_SEARCH_SOURCE' });
});

test('reports rate limits, redirects, and malformed JSON with stable error codes', async () => {
  for (const [response, code] of [
    [new Response('', { status: 403 }), 'SEARCH_RATE_LIMIT'],
    [new Response('', { status: 429 }), 'SEARCH_RATE_LIMIT'],
    [Response.redirect('https://outside.invalid/search', 302), 'SEARCH_UNAVAILABLE'],
    [new Response('<html>not JSON</html>'), 'SEARCH_INVALID_RESPONSE'],
    [new Response('{', { headers: { 'content-type': 'application/json' } }), 'SEARCH_INVALID_RESPONSE'],
    [githubResponse({ items: [] }), 'SEARCH_INVALID_RESPONSE'],
  ]) {
    await assert.rejects(searchPublicSaves('PS5 game', { fetchImpl: async () => response }), { code });
  }
});

test('distinguishes a transport failure from the request timeout', async (t) => {
  const fetchImpl = async (_url, { signal }) => {
    throw signal.reason ?? new Error('Transport details');
  };
  await assert.rejects(searchPublicSaves('PS5 game', { fetchImpl }), { code: 'SEARCH_UNAVAILABLE' });

  t.mock.method(AbortSignal, 'timeout', (milliseconds) => {
    assert.equal(milliseconds, 8000);
    return AbortSignal.abort(new DOMException('Timed out', 'TimeoutError'));
  });
  await assert.rejects(searchPublicSaves('PS5 game', { fetchImpl }), { code: 'SEARCH_TIMEOUT' });
});

test('bounds and cancels an oversized response even without a content-length header', async () => {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(256 * 1024));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() { cancelled = true; },
  });
  const response = new Response(body, { headers: { 'content-type': 'application/json' } });
  await assert.rejects(searchPublicSaves('PS5 game', { fetchImpl: async () => response }),
    { code: 'SEARCH_RESPONSE_TOO_LARGE' });
  assert.equal(cancelled, true);
});

test('cancels a response above the declared content-length limit before reading it', async () => {
  let pulled = false;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      pulled = true;
      controller.close();
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const response = new Response(body, {
    headers: { 'content-type': 'application/json', 'content-length': String(256 * 1024 + 1) },
  });
  await assert.rejects(searchPublicSaves('PS5 game', { fetchImpl: async () => response }),
    { code: 'SEARCH_RESPONSE_TOO_LARGE' });
  assert.equal(pulled, false);
  assert.equal(cancelled, true);
});
