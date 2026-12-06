export const editions = {
  "zh-HK": { slug: "hong-kong", label: "繁體中文（香港）" },
  "zh-MO": { slug: "macao", label: "繁體中文（澳門）" },
  "zh-TW": { slug: "taipei", label: "繁體中文（台灣）" },
  "en-US": { slug: "new-york", label: "English (US)" },
};

export function editionFor(request) {
  const selected = new URL(request.url).searchParams.get("region");
  if (Object.hasOwn(editions, selected)) return selected;
  const languages = (request.headers.get("Accept-Language") || "").toLowerCase().split(",").map(choice => {
    const [tag, weight] = choice.trim().split(";").map(s => s.trim());
    return { tag, weight: weight ? Number(weight.replace(/^q=/, "")) : 1 };
  }).filter(choice => choice.weight > 0 && choice.weight <= 1).sort((a, b) => b.weight - a.weight);
  for (const { tag } of languages) {
    if (/^en(?:-|$)/.test(tag)) return "en-US";
    if (/^zh(?:-|$)/.test(tag)) {
      if (tag.endsWith("-mo")) return "zh-MO";
      if (tag.endsWith("-tw")) return "zh-TW";
      return "zh-HK";
    }
  }
  return "zh-HK";
}

export function gameHref(code, port) {
  const query = new URLSearchParams({ region: code });
  if (port) query.set("port", port);
  return "/?" + query.toString();
}

export const guideHref = (code) => "/guide/" + editions[code].slug + "/";
