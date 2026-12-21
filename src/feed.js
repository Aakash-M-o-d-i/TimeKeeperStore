import { useState, useEffect } from "react";
import { catalog } from "./store";

const sources = {
  Explore: "feed",
  Trending: "trending",
  Popular: "most-popular",
  Releases: "new-releases",
};
const platforms = { A: "android", W: "windows", M: "macos", L: "linux" };
const topics = {
  AI: ["ai"],
  Privacy: ["privacy", "security"],
  Networking: ["networking", "browser", "messaging"],
  Media: ["audio", "video", "photo"],
  Social: ["social"],
  Reading: ["reader", "notes"],
  Tools: ["launcher", "backup", "self-hosted"],
};
const cache = new Map();
export function useFeed(source, platform) {
  const key = source + platform;
  const [state, update] = useState({});
  useEffect(() => {
    const cached = cache.get(key);
    if (cached && Date.now() - cached.time < 3600000) {
      update(cached);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let active = true;
    const list = platform ? [platform] : Object.keys(platforms);
    Promise.allSettled(
      list.map(async (p) => {
        const url =
          "https://raw.githubusercontent.com/komi-store/komi-store-backend-data/main/cached-data/" +
          sources[source] +
          "/" +
          platforms[p] +
          ".json";
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw Error(response.status);
        const { repositories } = await response.json();
        return repositories.map((r) => ({ ...r, os: p }));
      }),
    ).then((results) => {
      clearTimeout(timer);
      if (!active) return;
      const repos = new Map();
      for (const { value } of results) {
        for (const r of value || []) {
          if (!/^[\w.-]+\/[\w.-]+$/.test(r.fullName)) continue;
          const id = r.fullName.toLowerCase();
          const existing = repos.get(id);
          if (existing) {
            if (!existing.platforms.includes(r.os)) existing.platforms += r.os;
            continue;
          }
          const local = catalog.find((a) => a.repo.toLowerCase() === id);
          const systems = Object.keys(platforms)
            .filter(
              (p) =>
                p === r.os ||
                r[
                  "hasInstallers" +
                    platforms[p][0].toUpperCase() +
                    platforms[p].slice(1)
                ],
            )
            .join("");
          repos.set(id, {
            id: r.fullName,
            repo: r.fullName,
            name: r.name,
            remote: true,
            description: r.description,
            language: r.language,
            avatar: r.owner?.avatarUrl?.startsWith(
              "https://avatars.githubusercontent.com/",
            )
              ? r.owner.avatarUrl
              : null,
            forks: r.forksCount,
            issues: r.openIssuesCount,
            license: r.licenseSpdxId,
            ...local,
            platforms: systems,
            stars: r.stargazersCount,
            downloads: r.downloadCount,
            date: r.latestReleaseDate?.slice(0, 10),
            score: r.trendingScore || 0,
            codes: r.topicCodes || [],
          });
        }
      }
      const result = { key, time: Date.now(), apps: [...repos.values()] };
      if (result.apps.length) cache.set(key, result);
      update(result);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, source, platform]);
  return state.key === key ? state.apps : [];
}

export function filterFeed(
  remote,
  { platform, hidden, category, chart, catalog },
) {
  const matches = (a) =>
    !hidden.includes(a.id) &&
    a.platforms.includes(platform) &&
    (chart ||
      category === "All" ||
      a.category === category ||
      a.codes?.some((code) => topics[category]?.includes(code)));
  const local = catalog.filter(matches);
  const items = remote.filter(matches);
  if (!chart)
    return [
      ...local,
      ...items.filter((a) => !catalog.some((b) => b.id === a.id)),
    ];
  const results = remote.length ? items : local;
  if (chart === "Popular")
    return results.sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0));
  if (chart === "Releases")
    return results.sort((a, b) =>
      (b.date || b.release?.date || "").localeCompare(
        a.date || a.release?.date || "",
      ),
    );
  const daily = (a) =>
    a.score ??
    a.downloads /
      (1 + Math.max(0, (Date.now() - Date.parse(a.release.date)) / 86400000));
  return results.sort((a, b) => daily(b) - daily(a));
}
