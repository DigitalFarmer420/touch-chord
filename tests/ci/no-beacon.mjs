// CI serves the app from localhost, so the Cloudflare Web Analytics beacon (index.html) would report to
// cloudflareinsights.com and log CORS errors that the checks count. Every context gets an empty beacon.
export function noBeacon(browser) {
  const nc = browser.newContext.bind(browser);
  browser.newContext = async opts => {
    const c = await nc(opts);
    await c.route(/^https:\/\/(static\.)?cloudflareinsights\.com\//, r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    return c;
  };
  return browser;
}
