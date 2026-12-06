import { accountMeta, eligible, siteTag } from "../../server/pier-publisher.mjs";
import { editionFor, editions } from "../editions.mjs";
import { fieldNotes } from "../field-notes.mjs";
export async function onRequestGet(context) {
  const code = editionFor(context.request);
  const response = code === "zh-HK"
    ? await context.next()
    : await context.env.ASSETS.fetch(new URL("/editions/" + editions[code].slug + "/", context.request.url));
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const headers = new Headers(response.headers);
  const paid = eligible(context.request);
  headers.set(
    "Content-Security-Policy",
    paid
      ? "default-src 'self'; script-src 'nonce-" +
          nonce +
          "' 'strict-dynamic' https:; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self' data:; media-src https: blob:; frame-src https:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
      : "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
  headers.set("Cache-Control", "private, no-store");
  headers.set("Content-Language", code);
  headers.append("Vary", "Accept-Language");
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
  const port = new URL(context.request.url).searchParams.get("port");
  if (Object.hasOwn(editions, port) && port !== code) {
    html.on("#pier-poster img", { element(e) {
      e.setAttribute("src", "/art/" + editions[port].slug + ".png");
      e.setAttribute("alt", fieldNotes(code).ports[port].name);
    } }).on("[data-port-card]", { element(e) {
      if (e.getAttribute("data-port-card") === port) e.removeAttribute("hidden");
      else e.setAttribute("hidden", "");
    } }).on(".language-form", { element(e) {
      e.append('<input type="hidden" name="port" value="' + port + '">', { html: true });
    } });
  }
  return siteTag(html, accountMeta(context.request)).transform(
    new Response(response.body, { status: response.status, headers }),
  );
}
