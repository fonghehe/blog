export interface Filters {
  query: string;
  category: string | null;
  page: number;
}

interface SearchablePost {
  title: string;
  description: string;
  tags: string[];
}

interface CategoryMatch {
  id: string;
  matchTags: string[];
}

export function readFilters(search: string, categories: string[]): Filters {
  const params = new URLSearchParams(search);
  const category = params.get("category");
  const value = params.get("page") || "1";
  const page = /^\d+$/.test(value) ? Number(value) : 1;
  return {
    query: (params.get("q") || "").slice(0, 200),
    category: category && categories.includes(category) ? category : null,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function writeFilters(href: string, filters: Filters): string {
  const url = new URL(href, "https://blog.invalid");
  for (const [key, value] of [
    ["q", filters.query.trim()],
    ["category", filters.category || ""],
    ["page", filters.page > 1 ? String(filters.page) : ""],
  ]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  return url.pathname + url.search + url.hash;
}

export function clampPage(page: number, totalPages: number): number {
  return Math.max(1, Math.min(page, totalPages || 1));
}

export function filterPosts<T extends SearchablePost>(
  posts: T[],
  filters: Pick<Filters, "query" | "category">,
  categories: CategoryMatch[],
): T[] {
  const category = categories.find((c) => c.id === filters.category);
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return posts.filter((post) => {
    if (category && !post.tags.some((tag) =>
      category.matchTags.some((match) => match.toLowerCase() === tag.toLowerCase()),
    )) return false;
    const text = [post.title, post.description, ...post.tags].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

export function localePrefix(url: string): string {
  return url.match(/^\/(en|ja|zh-tw|zh-hk)(?:\/|$)/)?.[0].replace(/\/$/, "") || "";
}

interface IndexedPost {
  url: string;
  tags: string[];
  date: string;
  series?: string;
}

// Build once per content module. Store positions to preserve the input order
// when two posts tie on both score and date.
export function createPostIndex<T extends IndexedPost>(posts: T[]) {
  const tags = new Map<string, number[]>();
  const series = new Map<string, T[]>();
  function add<V>(index: Map<string, V[]>, key: string, value: V) {
    const list = index.get(key);
    if (list) list.push(value);
    else index.set(key, [value]);
  }

  posts.forEach((post, position) => {
    const prefix = localePrefix(post.url);
    for (const tag of post.tags) add(tags, prefix + "/" + tag.toLowerCase(), position);
    if (post.series && post.url.startsWith(prefix + "/posts/")) {
      add(series, prefix + "/" + post.series, post);
    }
  });

  return {
    related(url: string, currentTags: string[], limit = 3): T[] {
      const prefix = localePrefix(url);
      const scores = new Map<number, number>();
      for (const tag of new Set(currentTags.map(tag => tag.toLowerCase()))) {
        for (const i of tags.get(prefix + "/" + tag) ?? []) {
          if (posts[i].url !== url) scores.set(i, (scores.get(i) ?? 0) + 1);
        }
      }
      return [...scores]
        .sort(([a, x], [b, y]) => y - x || posts[b].date.localeCompare(posts[a].date) || a - b)
        .slice(0, limit)
        .map(([i]) => posts[i]);
    },
    inSeries(url: string, name: string): T[] {
      const list = series.get(localePrefix(url) + "/" + name) ?? [];
      return list.filter(post => post.url !== url).slice(0, 5);
    },
  };
}
