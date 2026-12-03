import { accountMeta, eligible, siteTag } from "../../server/pier-publisher.mjs";
export async function onRequestGet(context) {
  const response = await context.next();
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const headers = new Headers(response.headers);
  const paid = eligible(context.request);
  headers.set(
    "Content-Security-Policy",
    paid
      ? "default-src 'self'; script-src 'nonce-" +
          nonce +
          "' 'strict-dynamic' https:; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self' data:; media-src https: blob:; frame-src https:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
      : "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  );
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "no-referrer");
  headers.delete("content-length");
  headers.delete("etag");
  const html = new HTMLRewriter()
    .on("html", {
      element(e) {
        e.setAttribute("data-ads", paid ? "eligible" : "off");
      },
    })
    .on("script", {
      element(e) {
        e.setAttribute("nonce", nonce);
      },
    });
  return siteTag(html, accountMeta(context.request)).transform(
    new Response(response.body, { status: response.status, headers }),
  );
}
