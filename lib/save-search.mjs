const GITHUB_SEARCH = 'https://api.github.com/search/repositories';
const GITHUB_HOME = 'https://github.com';
const WEB_SEARCH = 'https://duckduckgo.com/';
const MAX_QUERY_LENGTH = 96;
const MAX_DESCRIPTION_LENGTH = 280;
const MAX_RESULTS = 15;
const MAX_RESPONSE_BYTES = 256 * 1024;
const TIMEOUT_MS = 8000;

const TITLE_PATTERN = /^[\p{L}\p{M}\p{N}\p{Zs}.,:!?&+()'’™®-]+$/u;
const REPO_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/(?!\.\.?$)[a-z\d_.-]{1,100}$/i;

const ERROR_MESSAGES = {
  INVALID_SEARCH_QUERY: 'Enter a game title with up to 96 characters.',
  INVALID_SEARCH_SOURCE: 'Invalid public save source.',
  SEARCH_RATE_LIMIT: 'GitHub public search is rate limited.',
  SEARCH_TIMEOUT: 'GitHub public search timed out.',
  SEARCH_UNAVAILABLE: 'GitHub public search is unavailable.',
  SEARCH_INVALID_RESPONSE: 'GitHub returned an invalid search response.',
  SEARCH_RESPONSE_TOO_LARGE: 'GitHub returned a search response above the size limit.',
};

class SaveSearchError extends Error {
  constructor(code) {
    super(ERROR_MESSAGES[code]);
    this.code = code;
  }
}

function gameTitle(query) {
  if (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH || !TITLE_PATTERN.test(query) ||
      !/[\p{L}\p{N}]/u.test(query)) {
    throw new SaveSearchError('INVALID_SEARCH_QUERY');
  }
  return query.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ');
}

function isRepoSlug(value) {
  return typeof value === 'string' && value.length <= 140 && REPO_PATTERN.test(value);
}

/** Build an HTTPS URL for a browser without performing a request. */
export function publicSaveSourceUrl(kind, value) {
  if (kind === 'web') {
    const url = new URL(WEB_SEARCH);
    url.searchParams.set('q', `"${gameTitle(value)}" PS5 save file`);
    return url.href;
  }
  if ((kind !== 'repo' && kind !== 'releases') || !isRepoSlug(value)) {
    throw new SaveSearchError('INVALID_SEARCH_SOURCE');
  }
  const path = kind === 'releases' ? `${value}/releases` : value;
  return `${GITHUB_HOME}/${path}`;
}

async function readSearchJson(response) {
  if (Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
    throw new SaveSearchError('SEARCH_RESPONSE_TOO_LARGE');
  }
  const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (!response.body || (contentType !== 'application/json' && contentType !== 'application/vnd.github+json')) {
    throw new SaveSearchError('SEARCH_INVALID_RESPONSE');
  }

  const bytes = new Uint8Array(MAX_RESPONSE_BYTES);
  const reader = response.body.getReader();
  let length = 0;
  let complete = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        complete = true;
        break;
      }
      if (length + value.byteLength > MAX_RESPONSE_BYTES) {
        throw new SaveSearchError('SEARCH_RESPONSE_TOO_LARGE');
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    if (!complete) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
  } catch {
    throw new SaveSearchError('SEARCH_INVALID_RESPONSE');
  }
}

function searchResults(data) {
  if (!Array.isArray(data?.items) || typeof data.incomplete_results !== 'boolean') {
    throw new SaveSearchError('SEARCH_INVALID_RESPONSE');
  }

  // Retain only display fields. Build links from the validated slug separately.
  const seen = new Set();
  const items = [];
  for (const item of data.items.slice(0, MAX_RESULTS)) {
    if (item?.private !== false || !isRepoSlug(item.full_name)) continue;
    const repo = item.full_name;
    const key = repo.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const description = typeof item.description === 'string'
      ? item.description.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, MAX_DESCRIPTION_LENGTH).toWellFormed()
      : '';
    const stars = Number.isSafeInteger(item.stargazers_count) && item.stargazers_count >= 0
      ? item.stargazers_count
      : 0;
    items.push({ repo, description, stars });
  }
  return { items, incomplete: data.incomplete_results };
}

/** Search the first page of public GitHub repositories for a PS5 game title. */
export async function searchPublicSaves(query, { fetchImpl = globalThis.fetch } = {}) {
  const url = new URL(GITHUB_SEARCH);
  url.searchParams.set('q', `"${gameTitle(query)}" PS5 save in:name,description,readme is:public`);
  url.searchParams.set('per_page', String(MAX_RESULTS));
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let response;
  try {
    response = await fetchImpl(url.href, {
      method: 'GET',
      credentials: 'omit',
      redirect: 'error',
      signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'HTransferPS5',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (response.status === 403 || response.status === 429) {
      throw new SaveSearchError('SEARCH_RATE_LIMIT');
    }
    if (!response.ok || response.redirected || (response.url && response.url !== url.href)) {
      throw new SaveSearchError('SEARCH_UNAVAILABLE');
    }
    return searchResults(await readSearchJson(response));
  } catch (error) {
    if (signal.aborted) throw new SaveSearchError('SEARCH_TIMEOUT');
    if (error instanceof SaveSearchError) throw error;
    throw new SaveSearchError('SEARCH_UNAVAILABLE');
  } finally {
    if (response?.body && !response.bodyUsed) void response.body.cancel().catch(() => {});
  }
}
