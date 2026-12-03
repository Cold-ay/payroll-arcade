import { accountMeta, siteTag } from "../server/pier-publisher.mjs";
export async function onRequestGet(context) {
  const response = await context.next(),
    id = accountMeta(context.request);
  if (!id || !response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  return siteTag(new HTMLRewriter(), id).transform(response);
}
