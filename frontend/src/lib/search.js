import { get } from "./api";

// Normalisasi response GET /api/v1/search menjadi struktur konsisten untuk SearchBox & SearchPage.
export async function searchAll(query, { signal } = {}) {
  const term = typeof query === "string" ? query.trim() : "";
  if (!term) return { articles: [], users: [], topics: [] };

  const json = await get(`/search?q=${encodeURIComponent(term)}`, { signal });
  const data = json?.data || {};
  const articles = Array.isArray(data.articles) ? data.articles : [];
  const rawUsers = Array.isArray(data.users)
    ? data.users
    : Array.isArray(data.people)
      ? data.people
      : [];
  const rawTopics = Array.isArray(data.topics) ? data.topics : [];
  const topics = rawTopics
    .map((t) => (typeof t === "string" ? { id: t, name: t, slug: t } : t))
    .filter((t) => t && t.name);

  return { articles, users: rawUsers, topics };
}
