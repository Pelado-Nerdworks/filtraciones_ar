/**
 * Tests for the CloudFront Function that routes the production site.
 *
 * The function runs at the edge on a runtime with no module system, so the
 * source in `examples/prod/site_router.js` cannot export anything: it is
 * read from disk and evaluated in a `node:vm` sandbox, and `handler` is taken
 * out of the sandbox by name. That is also exactly how Terraform ships it
 * (`code = file(...)`), so what is tested here is the deployed source itself,
 * character for character.
 *
 * Run with `npm test`.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const ROUTER_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '../examples/prod/site_router.js',
);
const ROUTER_SOURCE = readFileSync(ROUTER_PATH, 'utf8');

interface ValueField {
  value: string;
  multiValue?: readonly { value: string }[];
}

interface CloudFrontRequest {
  method: string;
  uri: string;
  querystring: Record<string, ValueField> | string;
  headers: Record<string, ValueField>;
  cookies: Record<string, ValueField>;
}

interface CloudFrontResult {
  statusCode?: number;
  statusDescription?: string;
  headers?: Record<string, ValueField>;
  uri?: string;
}

const sandbox = createContext({});
runInContext(ROUTER_SOURCE, sandbox, { filename: ROUTER_PATH });
const handler = runInContext('handler', sandbox) as (event: {
  request: CloudFrontRequest;
}) => CloudFrontResult & Partial<CloudFrontRequest>;

/** A viewer-request event as CloudFront builds it. */
function request(
  uri: string,
  options: { host?: string; querystring?: Record<string, ValueField> | string } = {},
): CloudFrontRequest {
  const { host = 'filtraciones.ar', querystring = {} } = options;
  return {
    method: 'GET',
    uri,
    querystring,
    headers: host === '' ? {} : { host: { value: host } },
    cookies: {},
  };
}

function route(req: CloudFrontRequest) {
  return handler({ request: req });
}

/** The Location of a redirect, or null when the function passed the request on. */
function redirectTo(result: CloudFrontResult): string | null {
  if (result.statusCode === undefined) {
    return null;
  }
  assert.equal(result.statusCode, 301);
  assert.equal(result.statusDescription, 'Moved Permanently');
  return result.headers?.location?.value ?? null;
}

describe('the function stays deployable', () => {
  it('fits the CloudFront limit and defines the entry point', () => {
    assert.ok(Buffer.byteLength(ROUTER_SOURCE, 'utf8') < 10240);
    assert.equal(typeof handler, 'function');
  });

  it('uses no module syntax, which the edge runtime does not have', () => {
    const code = ROUTER_SOURCE.split('\n')
      .filter((line) => !line.trimStart().startsWith('//'))
      .join('\n');
    assert.doesNotMatch(code, /\b(import|export|require)\b/);
  });
});

describe('directory paths reach the Astro index', () => {
  it('serves the home page for the root', () => {
    assert.equal(route(request('/')).uri, '/index.html');
  });

  it('serves a page requested without a trailing slash', () => {
    assert.equal(route(request('/estadisticas')).uri, '/estadisticas/index.html');
  });

  it('serves the same page requested with a trailing slash', () => {
    assert.equal(route(request('/estadisticas/')).uri, '/estadisticas/index.html');
  });

  it('serves a nested record page', () => {
    assert.equal(
      route(request('/filtracion/ej-2025-09-mutual')).uri,
      '/filtracion/ej-2025-09-mutual/index.html',
    );
  });

  it('leaves an asset with an extension alone', () => {
    for (const uri of ['/favicon.svg', '/_astro/estadisticas.T7d_rtYB.css', '/404.html']) {
      assert.equal(route(request(uri)).uri, uri);
    }
  });

  it('leaves a path whose last segment has a dot alone', () => {
    // A dot anywhere in the last segment means S3 should answer the key as is,
    // rather than being sent to a directory that does not exist.
    assert.equal(route(request('/filtracion/ej.2025.09')).uri, '/filtracion/ej.2025.09');
  });

  it('is not confused by a dot in a parent segment', () => {
    assert.equal(route(request('/a.b/estadisticas')).uri, '/a.b/estadisticas/index.html');
  });

  it('passes the request on instead of answering it', () => {
    const result = route(request('/estadisticas'));
    assert.equal(result.statusCode, undefined);
    assert.equal(result.method, 'GET');
  });

  it('does not redirect a request that already arrived at the apex', () => {
    assert.equal(redirectTo(route(request('/'))), null);
  });

  it('does not redirect when the host header is missing', () => {
    assert.equal(redirectTo(route(request('/', { host: '' }))), null);
  });

  it('does not redirect another host that merely contains www', () => {
    const result = route(request('/', { host: 'www.filtraciones.ar.example.com' }));
    assert.equal(redirectTo(result), null);
  });
});

describe('www redirects to the canonical apex', () => {
  const www = { host: 'www.filtraciones.ar' };

  it('redirects the root', () => {
    assert.equal(redirectTo(route(request('/', www))), 'https://filtraciones.ar/');
  });

  it('keeps the path', () => {
    assert.equal(
      redirectTo(route(request('/filtracion/ej-2025-09-mutual', www))),
      'https://filtraciones.ar/filtracion/ej-2025-09-mutual',
    );
  });

  it('does not rewrite the path to index.html before redirecting', () => {
    // The apex request that follows gets rewritten; doing it here would make
    // the index file visible in the address bar.
    assert.equal(
      redirectTo(route(request('/estadisticas/', www))),
      'https://filtraciones.ar/estadisticas/',
    );
  });

  it('adds no question mark when there is no query string', () => {
    const location = redirectTo(route(request('/estadisticas', www)));
    assert.equal(location, 'https://filtraciones.ar/estadisticas');
    assert.ok(!location?.includes('?'));
  });

  it('keeps a single query parameter', () => {
    const location = redirectTo(
      route(
        request('/', {
          ...www,
          querystring: { anio: { value: '2025' } },
        }),
      ),
    );
    assert.equal(location, 'https://filtraciones.ar/?anio=2025');
  });

  it('keeps several query parameters', () => {
    const location = redirectTo(
      route(
        request('/', {
          ...www,
          querystring: { anio: { value: '2025' }, riesgo: { value: 'alto' } },
        }),
      ),
    );
    assert.equal(location, 'https://filtraciones.ar/?anio=2025&riesgo=alto');
  });

  it('keeps a repeated parameter once per value', () => {
    const location = redirectTo(
      route(
        request('/', {
          ...www,
          querystring: {
            riesgo: {
              value: 'alto',
              multiValue: [{ value: 'alto' }, { value: 'medio' }],
            },
          },
        }),
      ),
    );
    assert.equal(location, 'https://filtraciones.ar/?riesgo=alto&riesgo=medio');
  });

  it('keeps percent-encoded values exactly as they arrived', () => {
    // CloudFront hands the function the value the viewer sent, still encoded.
    // Decoding and re-encoding here is how a search term gets mangled.
    const location = redirectTo(
      route(
        request('/', {
          ...www,
          querystring: { q: { value: 'obra%20social%20p%C3%BAblica' } },
        }),
      ),
    );
    assert.equal(location, 'https://filtraciones.ar/?q=obra%20social%20p%C3%BAblica');
  });

  it('keeps a parameter that was sent without a value', () => {
    const location = redirectTo(
      route(request('/', { ...www, querystring: { q: { value: '' } } })),
    );
    assert.equal(location, 'https://filtraciones.ar/?q=');
  });

  it('keeps a path that is itself percent-encoded', () => {
    assert.equal(
      redirectTo(route(request('/filtracion/ej-2025-09-mutual%20sur', www))),
      'https://filtraciones.ar/filtracion/ej-2025-09-mutual%20sur',
    );
  });

  it('accepts a query string that is already a plain string', () => {
    const location = redirectTo(
      route(request('/', { ...www, querystring: 'anio=2025&riesgo=alto' })),
    );
    assert.equal(location, 'https://filtraciones.ar/?anio=2025&riesgo=alto');
  });

  it('leaves the empty query string object out of the redirect', () => {
    assert.equal(redirectTo(route(request('/', www))), 'https://filtraciones.ar/');
  });
});
