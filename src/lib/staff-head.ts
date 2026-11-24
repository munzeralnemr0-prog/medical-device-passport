import { HOSPITAL_NAME } from "@/lib/strings";

/** Head tags for signed-in pages: named, described, and kept out of search results. */
export function staffHead(title: string, description: string) {
  const full = `${title} · ${HOSPITAL_NAME}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  };
}
