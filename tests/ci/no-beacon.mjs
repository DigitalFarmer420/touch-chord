// CI serves the app from localhost, so the Cloudflare Web Analytics beacon
// (index.html) would POST to cloudflareinsights.com and log CORS / access-control
// pageerrors. Every context routes those hosts to an empty 200 (CORS headers
// included: WebKit still checks them on a fulfil). The same route is installed
// on each page, and an init script drops fetch/XHR to those hosts, because
// Playwright's context routes can miss the request in WebKit once the app
// service worker is active.
const BEACON = /https?:\/\/(?:static\.)?cloudflareinsights\.com\b/i;
const GLOB = '**/*cloudflareinsights.com/**';

function fulfill(route) {
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': '*',
    'access-control-allow-headers': '*',
  };
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
  return route.fulfill({ status: 200, contentType: 'application/javascript', headers, body: '' });
}

async function install(context) {
  await context.route(BEACON, fulfill);
  await context.route(GLOB, fulfill);
  context.on('page', page => { page.route(GLOB, fulfill).catch(() => {}); });
  await context.addInitScript(() => {
    const hit = u => { try { return /(^|\.)cloudflareinsights\.com$/i.test(new URL(u, location.href).hostname); } catch (e) { return false; } };
    const empty = () => Promise.resolve(new Response('', { status: 204 }));
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      const u = typeof input === 'string' ? input : input && input.url;
      return hit(u) ? empty() : origFetch.apply(this, arguments);
    };
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      this.__tcCf = hit(url);
      return origOpen.call(this, method, this.__tcCf ? 'data:,' : url, ...rest);
    };
    XMLHttpRequest.prototype.send = function (...args) {
      if (this.__tcCf) return;
      return origSend.apply(this, args);
    };
  });
}

export function noBeacon(browser) {
  const nc = browser.newContext.bind(browser);
  browser.newContext = async opts => {
    const c = await nc(opts);
    await install(c);
    return c;
  };
  return browser;
}
