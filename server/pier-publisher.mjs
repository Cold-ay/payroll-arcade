import settings from "../dist/pier-settings.js";

export const publisher = settings;
function isPier(request, s) {
  return new URL(request.url).origin === s.gameOrigin;
}
export function accountMeta(request, s = settings) {
  return isPier(request, s) && /^pub-[0-9]{16}$/.test(s.publisherId) ? "ca-" + s.publisherId : null;
}
export function sellerFile(request, s = settings) {
  const lines = s.authorizedSellers;
  const valid = (line) =>
    typeof line === "string" &&
    /^[a-z0-9.-]+\s*,\s*[a-zA-Z0-9._-]+\s*,\s*(DIRECT|RESELLER)(?:\s*,\s*[a-zA-Z0-9]+)?$/.test(line) &&
    !/[\r\n]/.test(line);
  if (!isPier(request, s) || !Array.isArray(lines) || !lines.length || !lines.every(valid))
    return new Response("No published seller records.\n", {
      status: 404,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
export function eligible(request, s = settings) {
  const region = request.cf?.country;
  return (
    isPier(request, s) &&
    new URL(request.url).pathname === "/" &&
    s.validUnit(s.adUnitPath) &&
    typeof region === "string" &&
    s.markets.includes(region) &&
    request.headers.get("Sec-GPC") !== "1"
  );
}
export function siteTag(rewriter, id) {
  if (id)
    rewriter.on("head", {
      element(e) {
        e.append('<meta name="google-adsense-account" content="' + id + '">', { html: true });
      },
    });
  return rewriter;
}
