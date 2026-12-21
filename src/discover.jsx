import { englishCopy } from "./english";
import { useFeed, filterFeed } from "./feed";
import React, { useState, useEffect } from "react";
import {
  ChevronRight,
  Clock3,
  Download,
  Heart,
  Star,
  Search,
  Ellipsis,
  PackageOpen,
  ArrowRight,
  X,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import {
  useStore,
  systems,
  Logo,
  number,
  elapsed,
  Tabs,
  useGithub,
  parseRepo,
  platforms,
} from "./store";

export function HeartButton({ app }) {
  const { saved, save } = useStore();
  const on = saved.some((a) => a.id === app.id);
  return (
    <button
      className="heart"
      aria-label={(on ? "Unsave " : "Save ") + app.name}
      aria-pressed={on}
      onClick={() => save(app)}
    >
      <Heart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
function Card({ app, rank, chart }) {
  const { open, show } = useStore();
  return (
    <article
      className="card"
      onContextMenu={(e) => {
        e.preventDefault();
        show({ actions: app });
      }}
    >
      <button
        className="cardBody"
        aria-label={"Read " + app.name}
        onClick={() => open(app)}
      >
        <span className="identity">
          <Logo app={app} />
          <span className="name">
            <strong>{app.name}</strong>
            <small>
              @{app.repo.split("/")[0]}
              {app.language && (
                <>
                  {" "}
                  <i /> {app.language}
                </>
              )}
            </small>
          </span>
        </span>
        <span className="desc">{englishCopy(app.description, app.repo)}</span>
        <span className="tags">
          {[...app.platforms].map((p) => {
            const [label, Icon] = systems[p];
            return (
              <span key={p} title={label}>
                <Icon />
                <b>{label}</b>
              </span>
            );
          })}
          {!app.platforms && (
            <span>
              <FaGithub /> GitHub
            </span>
          )}
        </span>
        <span className="stats">
          <span title="GitHub stars">
            <Star fill="currentColor" />
            {number(app.stars)}
          </span>
          {app.downloads != null && (
            <span title="Downloads of the bundled release">
              <Download />
              {number(app.downloads)}
            </span>
          )}
          {(app.release || app.date) && (
            <span title={app.date || app.release.date}>
              <Clock3 />
              {elapsed(app.date || app.release.date)}
            </span>
          )}
          <b>
            Read <ChevronRight />
          </b>
        </span>
      </button>
      <div className="corner">
        {chart ? (
          <span className={"stamp " + chart}>
            {chart === "Releases"
              ? "Release"
              : "№ " + String(rank).padStart(2, "0")}
          </span>
        ) : (
          <HeartButton app={app} />
        )}
        <button
          aria-label={"Actions for " + app.name}
          onClick={() => show({ actions: app })}
        >
          <Ellipsis />
        </button>
      </div>
    </article>
  );
}
export function Grid({ apps, chart, empty = "No apps match your filters." }) {
  const { compact, visible } = useStore();
  apps = visible(apps);
  return apps.length ? (
    <div className={"grid " + (compact ? "compact" : "")}>
      {apps.map((app, i) => (
        <Card key={app.id} app={app} rank={i + 1} chart={chart} />
      ))}
    </div>
  ) : (
    <div className="empty">
      <PackageOpen />
      <p>{empty}</p>
    </div>
  );
}
export function Discover({ charts }) {
  const {
    platform,
    category,
    chooseCategory,
    apps: catalog,
    visible,
    hidden,
    chart,
    setChart,
    setPlatform,
  } = useStore();
  const remote = useFeed(charts ? chart : "Explore", platform);
  const apps = filterFeed(visible(remote), {
    catalog,
    platform,
    hidden,
    category,
    chart: charts && chart,
  });
  const [limit, more] = useState(30);
  useEffect(() => more(30), [category, platform, chart, charts]);
  return (
    <>
      {charts && (
        <Tabs
          options={["Trending", "Releases", "Popular"]}
          value={chart}
          onChange={setChart}
        />
      )}
      <div className="sectionTitle">
        <h2>
          {charts ? chart : category === "All" ? "Discover apps" : category}
        </h2>
        <span className="count">{apps.length}</span>
        <div className="rule" />
        {(platform || (!charts && category !== "All")) && (
          <button
            onClick={() => {
              setPlatform("");
              chooseCategory("All");
            }}
          >
            Reset filters <X />
          </button>
        )}
      </div>
      <Grid apps={apps.slice(0, limit)} chart={charts && chart} />
      {limit < apps.length && (
        <button className="primary more" onClick={() => more(limit + 30)}>
          Load more <ArrowRight />
        </button>
      )}
      <div className="end">End of results</div>
    </>
  );
}
export function SearchPage() {
  const { platform, query, setQuery, hidden, apps: catalog } = useStore();
  const term = query.trim();
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(term), 450);
    return () => clearTimeout(t);
  }, [term]);
  const [order, sort] = useState("Best match");
  const [page, next] = useState(1);
  const q = debounced
    .replace(/^https?:\/\/github.com\//, "")
    .replace(/\/$/, "");
  const request =
    q && q.length <= 200
      ? "search/repositories?per_page=18&page=" +
        page +
        "&q=" +
        encodeURIComponent(
          q +
            " archived:false" +
            (platform ? " " + platforms[platform][0] : ""),
        ) +
        (order === "Best match" ? "" : "&sort=" + order.toLowerCase())
      : null;
  const { data, error } = useGithub(request);
  const apps = catalog.filter(
    (a) =>
      a.platforms.includes(platform) &&
      !hidden.includes(a.id) &&
      [a.name, a.repo, a.category, a.language, a.description]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const results =
    data?.items
      .map(parseRepo)
      .filter(
        (a) =>
          !hidden.includes(a.id) &&
          !apps.some((b) => b.repo.toLowerCase() === a.repo.toLowerCase()),
      ) || [];
  return (
    <>
      <div className="searchBox">
        <Search />
        <input
          autoFocus
          type="search"
          value={query}
          maxLength={200}
          placeholder="Search apps, developers or GitHub repositories"
          onChange={(e) => {
            setQuery(e.target.value);
            next(1);
          }}
          aria-label="Search repositories"
        />
      </div>
      {term && (
        <>
          <div className="sectionTitle">
            <h2>GitHub results</h2>
            <div className="rule" />
            <select
              value={order}
              aria-label="Sort results"
              onChange={(e) => {
                sort(e.target.value);
                next(1);
              }}
            >
              {["Best match", "Stars", "Updated", "Forks"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
          {error ? (
            <p role="status">
              GitHub search unavailable. Try again later or browse the local
              catalog.
            </p>
          ) : term !== debounced || !data ? (
            <p>Searching GitHub…</p>
          ) : (
            <>
              <Grid apps={results} empty="No additional GitHub results." />
              <div className="actions">
                <button disabled={page === 1} onClick={() => next(page - 1)}>
                  Previous
                </button>
                <span>Page {page}</span>
                <button
                  disabled={page * 18 >= Math.min(data.total_count || 0, 990)}
                  onClick={() => {
                    next(page + 1);
                    scrollTo(0, 0);
                  }}
                >
                  Next <ArrowRight />
                </button>
              </div>
            </>
          )}
        </>
      )}
      <h2>Catalog</h2>
      <Grid apps={apps} />
    </>
  );
}
export function Developer({ owner }) {
  const { data } = useGithub("users/" + owner);
  const repos = useGithub(
    "users/" + owner + "/repos?sort=updated&per_page=100",
  );
  const [q, set] = useState("");
  const { apps: catalog } = useStore();
  const fallback = catalog.filter((a) => a.repo.split("/")[0] === owner);
  const apps = repos.data?.map(parseRepo) || fallback;
  return (
    <>
      <section className="panel">
        <h2>@{owner}</h2>
        <p>{englishCopy(data?.bio)}</p>
        <a href={"https://github.com/" + owner}>
          <FaGithub /> GitHub
        </a>
        {data && (
          <p>
            {data.public_repos} repositories · {data.followers} followers ·{" "}
            {data.following} following
          </p>
        )}
      </section>
      <div className="searchBox">
        <Search />
        <input
          placeholder="Search repositories"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {repos.error && <p>GitHub unavailable. Showing local entries.</p>}
      <Grid
        apps={apps.filter((a) =>
          a.name.toLowerCase().includes(q.toLowerCase()),
        )}
      />
    </>
  );
}
