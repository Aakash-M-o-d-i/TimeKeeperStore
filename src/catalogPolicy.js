import { catalog } from "./store";

export function catalogPolicy({ listings = [], removed = [] } = {}) {
  const blocked = new Set(removed);
  const isRemoved = (repo) => blocked.has(repo?.toLowerCase());
  const published = new Map(
    listings.map((app) => [
      app.repo.toLowerCase(),
      {
        ...app,
        id: app.repo,
        remote: true,
        score: 0,
        date: new Date(app.published).toISOString().slice(0, 10),
      },
    ]),
  );
  function visible(list) {
    const seen = new Set();
    const result = [];
    for (const app of list) {
      const key = app.repo.toLowerCase();
      if (blocked.has(key) || seen.has(key)) continue;
      seen.add(key);
      result.push(published.get(key) || app);
    }
    return result;
  }
  return {
    isRemoved,
    visible,
    apps: visible([...published.values(), ...catalog]),
  };
}
