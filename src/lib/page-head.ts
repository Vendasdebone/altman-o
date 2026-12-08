/** Leaf routes own their metadata; private pages must not be indexed. */
export function pageHead(title: string, description: string, privatePage = false) {
  return {
    meta: [
      { title: `${title} — ALTMan` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — ALTMan` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      ...(privatePage ? [{ name: "robots", content: "noindex" }] : []),
    ],
  };
}
