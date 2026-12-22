import type { ProxyOptions } from "vite"

/**
 * Proxies the API for the dev server, so writes also work when it is opened by IP or hostname.
 * Over plain HTTP the browser sends no `Sec-Fetch-Site`, leaving the API's CSRF check only an `Origin` it doesn't know.
 */
export function apiProxy(target: string, webOrigin: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    configure(proxy) {
      proxy.on("proxyReq", (proxyReq, req) => {
        // Only the page's own origin is translated: a foreign one must still be refused.
        if (req.headers.origin === `http://${req.headers.host}`) {
          proxyReq.setHeader("origin", webOrigin)
        }
      })
    },
  }
}
