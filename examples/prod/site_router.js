// CloudFront Function, runtime cloudfront-js-2.0, viewer-request event.
//
// Two jobs:
//   1. Redirect www.filtraciones.ar to the apex, keeping path and query string,
//      so the site has a single canonical host.
//   2. Rewrite extensionless paths to the directory index.html that Astro emits
//      with `build.format: 'directory'`, so /estadisticas and /estadisticas/
//      both reach /estadisticas/index.html.
//
// The file is loaded verbatim by infrastructure/prod/site.tf with file(), and
// exercised by tests/site-router.test.ts, which evaluates this source in a
// sandbox. Keep it free of imports, exports and Node globals: the runtime has
// none of them, and the test reads `handler` out of the sandbox by name.
//
// On query strings: in a viewer-request event `request.querystring` is an
// object with one field per parameter, never a string, so measuring its length
// says nothing and the earlier version of this code dropped every query on the
// redirect. Values arrive exactly as the viewer sent them, still
// percent-encoded, so they are reassembled verbatim: decoding and re-encoding
// here would be a second chance to mangle them.

function handler(event) {
  var request = event.request;
  var host = request.headers && request.headers.host ? request.headers.host.value : '';

  if (host === 'www.filtraciones.ar') {
    var location = 'https://filtraciones.ar' + request.uri;
    var query = formatQueryString(request.querystring);
    if (query !== '') {
      location += '?' + query;
    }
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: location } },
    };
  }

  var uri = request.uri;
  if (uri.charAt(uri.length - 1) === '/') {
    request.uri = uri + 'index.html';
  } else if (uri.substring(uri.lastIndexOf('/') + 1).indexOf('.') === -1) {
    request.uri = uri + '/index.html';
  }
  return request;
}

// Rebuilds `a=1&a=2&b=` from the parsed object. A parameter sent without a
// value ("?debug") comes in as an empty value and goes back out as "debug=",
// which is the same parameter for every reader of a query string.
function formatQueryString(querystring) {
  if (!querystring) {
    return '';
  }
  // A function may also hand CloudFront a plain string; accept one back.
  if (typeof querystring === 'string') {
    return querystring;
  }
  var parts = [];
  var names = Object.keys(querystring);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var parameter = querystring[name];
    if (parameter && parameter.multiValue) {
      for (var j = 0; j < parameter.multiValue.length; j++) {
        parts.push(name + '=' + parameter.multiValue[j].value);
      }
    } else {
      parts.push(name + '=' + (parameter && parameter.value ? parameter.value : ''));
    }
  }
  return parts.join('&');
}
