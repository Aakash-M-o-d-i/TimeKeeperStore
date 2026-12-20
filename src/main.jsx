import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  ChartNoAxesCombined,
  Search,
  UserRound,
  LibraryBig,
  Moon,
  Sun,
  LayoutGrid,
  LayoutList,
  ArrowLeft,
  Check,
  Layers,
  BrainCircuit,
  ShieldCheck,
  Globe,
  Film,
  Users,
  BookOpen,
  Wrench,
  Settings2,
  ArrowUp,
} from "lucide-react";
import "@fontsource/anton/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import {
  catalog,
  github,
  store,
  useStored,
  platforms,
  PlatformSelect,
  useGithub,
  parseRepo,
} from "./store";
import { Discover, SearchPage, Developer } from "./discover";
import { Details } from "./details";
import { Library, Profile, Overlay } from "./library";
import "./style.css";

const pages = {
  Explore: [Compass, "発見", "Discover apps"],
  "Top Charts": [ChartNoAxesCombined, "ランキング", "Charts & picks"],
  Search: [Search, "検索", "Discover repositories"],
  Library: [LibraryBig, "書庫", "Your library"],
  Profile: [UserRound, "あなた", "Settings & preferences"],
  app: [null, "詳細", "App details"],
  developer: [null, "開発者", "Developer"],
};
const categories = {
  All: Layers,
  AI: BrainCircuit,
  Privacy: ShieldCheck,
  Networking: Globe,
  Media: Film,
  Social: Users,
  Reading: BookOpen,
  Tools: Wrench,
};
const navItems = Object.keys(pages).slice(0, 5);
function route() {
  const [name, arg] = location.hash.slice(1).split("/");
  try {
    const page = decodeURIComponent(name),
      group = decodeURIComponent(arg || "");
    if (
      (navItems.includes(page) && (!group || page === "Library")) ||
      (page === "app" && /^[\w-]+\/[\w.-]+$/.test(group)) ||
      (page === "developer" && /^[\w-]+$/.test(group))
    )
      return { page, group };
  } catch {}
  return { page: "Explore", group: "" };
}
function RemoteApp({ repo }) {
  const { data, error } = useGithub("repos/" + repo);
  return data ? (
    <Details app={parseRepo(data)} />
  ) : (
    <p>{error ? "Unable to load this repository." : "Loading…"}</p>
  );
}
function Store() {
  const [{ page, group }, navigate] = useState(route);
  const [platform, setPlatform] = useStored("platform", "");
  const [saved, setSaved] = useStored("saved", []);
  const [collections, setCollections] = useStored("collections", []);
  const [downloads, setDownloads] = useStored("downloads", []);
  const [viewed, setViewed] = useStored("viewed", []);
  const [hidden, setHidden] = useStored("hidden", []);
  const [theme, setTheme] = useStored("theme", "Manga");
  const [paper, setPaper] = useStored("paper", "Day");
  const [accent, setAccent] = useStored("accent", "Crimson");
  const [compact, setCompact] = useStored("compact", false);
  const [modal, show] = useState(null);
  const [category, chooseCategory] = useState("All");
  const [chart, setChart] = useState("Trending");
  const [tab, setTab] = useState("Favorites");
  const [query, setQuery] = useState("");
  const [systemDark, setSystemDark] = useState(
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [scrolled, setScrolled] = useState(false);
  const current = paper === "System" ? (systemDark ? "Night" : "Day") : paper;
  const detail = page === "app" || page === "developer" || !!group;
  const browse = ["Explore", "Top Charts", "Search"].includes(page);
  const app =
    catalog.find((a) => a.repo === group) ||
    viewed.find((a) => a.repo === group) ||
    saved.find((a) => a.repo === group);
  function go(page, group = "") {
    show(null);
    const hash =
      "#" +
      encodeURIComponent(page) +
      (group ? "/" + encodeURIComponent(group) : "");
    if (location.hash !== hash) {
      history.pushState({ fromStore: true }, "", hash);
      navigate({ page, group });
    }
    scrollTo(0, 0);
  }
  function back() {
    if (history.state?.fromStore) history.back();
    else go("Explore");
  }
  useEffect(() => {
    function restore() {
      navigate(route());
      show(null);
    }
    function shortcut(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        go("Search");
        document.querySelector("input[type=search]")?.focus();
      }
    }
    const media = matchMedia("(prefers-color-scheme: dark)");
    const changed = () => setSystemDark(media.matches);
    const scroll = () => setScrolled(scrollY > 520);
    addEventListener("scroll", scroll);
    addEventListener("popstate", restore);
    addEventListener("keydown", shortcut);
    media.addEventListener("change", changed);
    return () => {
      removeEventListener("scroll", scroll);
      removeEventListener("popstate", restore);
      removeEventListener("keydown", shortcut);
      media.removeEventListener("change", changed);
    };
  }, []);
  useEffect(() => {
    document.documentElement.className = [theme, current, accent].join(" ");
    document.title =
      page === "Explore"
        ? "Time Keeper Store"
        : (app?.name || group || page) + " · Time Keeper Store";
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--panel")
        .trim();
    window.storeBack = () => {
      if (modal) show(null);
      else if (page !== "Explore") back();
      else return false;
      return true;
    };
  });
  function open(app) {
    setViewed([app, ...viewed.filter((a) => a.id !== app.id)].slice(0, 80));
    go("app", app.repo);
  }
  function save(app) {
    setSaved(
      saved.some((a) => a.id === app.id)
        ? saved.filter((a) => a.id !== app.id)
        : [app, ...saved],
    );
  }
  function record(file) {
    setDownloads(
      [file, ...downloads.filter((f) => f.url !== file.url)].slice(0, 100),
    );
  }
  async function share(app) {
    const url = github + app.repo;
    if (navigator.share) {
      try {
        await navigator.share({ url, title: app.name });
        show(null);
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    show({ share: url });
  }
  const context = {
    platform,
    setPlatform,
    category,
    chooseCategory,
    chart,
    setChart,
    tab,
    setTab,
    query,
    setQuery,
    saved,
    save,
    collections,
    setCollections,
    downloads,
    setDownloads,
    viewed,
    setViewed,
    hidden,
    setHidden,
    theme,
    setTheme,
    accent,
    setAccent,
    paper,
    setPaper,
    compact,
    modal,
    show,
    group,
    go,
    open,
    record,
    share,
  };
  const [, jp, subtitle] = pages[page];
  return (
    <store.Provider value={context}>
      <aside>
        <h4>
          Browse <span>航行</span>
        </h4>
        <nav>
          {navItems.map((name) => {
            const [Icon, label] = pages[name];
            return (
              <button
                key={name}
                aria-label={name}
                title={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon />
                <b>{name}</b>
                <small>{label}</small>
              </button>
            );
          })}
        </nav>
        {browse && (
          <>
            <h4>
              Platform <span>対応</span>
            </h4>
            {Object.entries(platforms).map(([key, [label, Icon]]) => (
              <button
                key={key}
                aria-label={label}
                title={label}
                aria-pressed={platform === key}
                onClick={() => {
                  setPlatform(key);
                  scrollTo(0, 0);
                }}
              >
                <Icon />
                <b>{label}</b>
                {platform === key && <Check />}
              </button>
            ))}
          </>
        )}
        {page === "Explore" && (
          <>
            <h4>
              Categories <span>部門</span>
            </h4>
            {Object.entries(categories).map(([label, Icon]) => (
              <button
                key={label}
                aria-label={label}
                title={label}
                aria-pressed={category === label}
                onClick={() => {
                  chooseCategory(label);
                  scrollTo(0, 0);
                }}
              >
                <Icon />
                <b>{label}</b>
              </button>
            ))}
          </>
        )}
        <div className="sideFoot">
          <button
            title="Appearance"
            aria-label="Appearance"
            onClick={() => go("Profile")}
          >
            <Settings2 />
            Appearance
          </button>
        </div>
      </aside>
      <main>
        <header>
          {detail ? (
            <button className="square" aria-label="Back" onClick={back}>
              <ArrowLeft />
            </button>
          ) : (
            <button
              className="brand"
              aria-label="Time Keeper Store home"
              onClick={() => go("Explore")}
            >
              <img src="/icon-192.png" alt="" />
            </button>
          )}
          <div className="mast">
            <h1>
              {page === "Explore" ? (
                <>
                  Time Keeper <em>Store</em>
                </>
              ) : detail ? (
                page === "app" ? (
                  "App details"
                ) : page === "developer" ? (
                  "Developer"
                ) : (
                  "Collection"
                )
              ) : (
                page
              )}
            </h1>
            <small>
              {jp} <i /> {subtitle}
            </small>
          </div>
          <div className="art" />
          <div className="tools">
            {page !== "Search" && (
              <button
                className="square"
                aria-label="Find apps"
                title="Search (Ctrl K)"
                onClick={() => go("Search")}
              >
                <Search />
              </button>
            )}
            {browse && (
              <button
                className="square layout"
                aria-label={compact ? "Comfortable view" : "Compact view"}
                title={compact ? "Comfortable view" : "Compact view"}
                onClick={() => setCompact(!compact)}
              >
                {compact ? <LayoutList /> : <LayoutGrid />}
              </button>
            )}
            <button
              className="square"
              aria-label="Toggle theme"
              title="Toggle theme"
              onClick={() => setPaper(current === "Day" ? "Night" : "Day")}
            >
              {current === "Day" ? <Moon /> : <Sun />}
            </button>
          </div>
        </header>
        {browse && (
          <div className="mobileFilters">
            <PlatformSelect value={platform} onChange={setPlatform} />
            {page === "Explore" && (
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => chooseCategory(e.target.value)}
              >
                {Object.keys(categories).map((c) => (
                  <option value={c} key={c}>
                    {c === "All" ? "All categories" : c}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div className="content">
          {page === "Explore" && <Discover />}
          {page === "Top Charts" && <Discover charts />}
          {page === "Search" && <SearchPage />}
          {page === "Library" && <Library />}
          {page === "Profile" && <Profile />}
          {page === "app" &&
            (app ? (
              <Details key={group} app={app} />
            ) : (
              <RemoteApp repo={group} />
            ))}
          {page === "developer" && <Developer owner={group} />}
        </div>
      </main>
      {scrolled && (
        <button
          className="square top"
          aria-label="Back to top"
          onClick={() => scrollTo(0, 0)}
        >
          <ArrowUp />
        </button>
      )}
      {modal && <Overlay />}
    </store.Provider>
  );
}
createRoot(document.getElementById("root")).render(<Store />);
if (
  import.meta.env.PROD &&
  !navigator.userAgent.includes("TimeKeeperAndroid") &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("/sw.js");
