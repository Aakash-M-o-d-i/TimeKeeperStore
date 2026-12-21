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
  native,
  github,
  store,
  useStore,
  useStored,
  platforms,
  PlatformSelect,
  useGithub,
  parseRepo,
} from "./store";
import { Portal } from "./portal";
import { catalogPolicy } from "./catalogPolicy";
import { Discover, SearchPage, Developer } from "./discover";
import { Details } from "./details";
import { Library, Profile, Overlay } from "./library";
import "./style.css";
import { Welcome, accountRequest } from "./account";

const pages = {
  Explore: [Compass, "Discover apps"],
  "Top Charts": [ChartNoAxesCombined, "Charts & picks"],
  Search: [Search, "Discover repositories"],
  Library: [LibraryBig, "Your library"],
  Profile: [UserRound, "Settings & preferences"],
  Admin: [ShieldCheck, "Super admin panel"],
  Submissions: [Layers, "Publisher portal"],
  app: [null, "App details"],
  developer: [null, "Developer"],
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
const portalPages = ["Admin", "Submissions"];
const welcomePages = ["Home", "Login", "Register"];
function route() {
  const [name, arg] = location.hash.slice(1).split("/");
  try {
    const page = decodeURIComponent(name),
      group = decodeURIComponent(arg || "");
    if (
      (!native &&
        (welcomePages.includes(page) || portalPages.includes(page))) ||
      (navItems.includes(page) && (!group || page === "Library")) ||
      (page === "app" && /^[\w-]+\/[\w.-]+$/.test(group)) ||
      (page === "developer" && /^[\w-]+$/.test(group))
    )
      return { page, group };
  } catch {}
  return { page: native ? "Explore" : "Home", group: "" };
}
function RemoteApp({ repo }) {
  const { isRemoved } = useStore();
  const { data, error } = useGithub("repos/" + repo);
  if (data && isRemoved(data.full_name))
    return <p>This app is no longer available in the store.</p>;
  return data ? (
    <Details app={parseRepo(data)} />
  ) : (
    <p>{error ? "Unable to load this repository." : "Loading…"}</p>
  );
}
function App() {
  const [session, setSession] = useState(null);
  const [policy, storePolicy] = useStored("storePolicy", {});
  const revision = React.useRef(0);
  function updatePolicy({ listings, removed }) {
    revision.current++;
    storePolicy({ listings, removed });
  }
  useEffect(() => {
    if (native) return;
    let subscribed = true;
    const sync = () => {
      const current = ++revision.current;
      accountRequest("session")
        .then((data) => {
          if (subscribed && current === revision.current) {
            setSession(data);
            if (data.policy) updatePolicy(data.policy);
          }
        })
        .catch(() => {
          if (subscribed)
            setSession((previous) => previous || { offline: true });
        });
    };
    sync();
    const timer = setInterval(() => {
      if (!document.hidden) sync();
    }, 30000);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      subscribed = false;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, []);
  if (!session && !native)
    return <div className="boot">Loading Time Keeper Store…</div>;
  return (
    <Store
      key={session?.user?.id || "guest"}
      session={session || {}}
      policy={native ? undefined : policy}
      updatePolicy={updatePolicy}
      updateUser={(user) => {
        revision.current++;
        setSession((prev) => ({ ...prev, user }));
      }}
    />
  );
}
function Store({ session, updateUser, policy, updatePolicy }) {
  const { apps, visible, isRemoved } = React.useMemo(
    () => catalogPolicy(policy),
    [policy],
  );
  const { user } = session;
  const prefix = user ? "account:" + user.id + ":" : "";
  const [{ page, group }, navigate] = useState(route);
  const [platform, setPlatform] = useStored("platform", "");
  const [saved, setSaved] = useStored(prefix + "saved", []);
  const [collections, setCollections] = useStored(prefix + "collections", []);
  const [downloads, setDownloads] = useStored(prefix + "downloads", []);
  const [viewed, setViewed] = useStored(prefix + "viewed", []);
  const [hidden, setHidden] = useStored(prefix + "hidden", []);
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
    !isRemoved(group) &&
    (apps.find((a) => a.repo.toLowerCase() === group.toLowerCase()) ||
      viewed.find((a) => a.repo === group) ||
      saved.find((a) => a.repo === group));
  useEffect(() => {
    if (isRemoved(modal?.actions?.repo || modal?.collect?.repo)) show(null);
  }, [modal, isRemoved]);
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
      page === "Explore" || page === "Home"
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
    ...session,
    apps,
    visible,
    isRemoved,
    updatePolicy,
    updateUser,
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
    saved: visible(saved),
    save,
    collections,
    setCollections,
    downloads: downloads.filter((file) => !isRemoved(file.repo)),
    setDownloads,
    viewed: visible(viewed),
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
  const needsLogin = portalPages.includes(page) && !user;
  if (welcomePages.includes(page) || needsLogin)
    return (
      <store.Provider value={context}>
        <Welcome page={needsLogin ? "Login" : page} />
        {modal && <Overlay />}
      </store.Provider>
    );
  const [, subtitle] = pages[page];
  return (
    <store.Provider value={context}>
      <aside>
        <h4>Browse</h4>
        <nav>
          {navItems.map((name) => {
            const [Icon] = pages[name];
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
              </button>
            );
          })}
        </nav>
        {browse && (
          <>
            <h4>Platform</h4>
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
            <h4>Categories</h4>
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
          {user && (
            <button title="My submissions" onClick={() => go("Submissions")}>
              <Layers />
              <b>My submissions</b>
            </button>
          )}
          {user?.isAdmin && (
            <button title="Admin panel" onClick={() => go("Admin")}>
              <ShieldCheck />
              <b>Admin panel</b>
            </button>
          )}
          {!native && (
            <button
              title={user ? "My account" : "Log in"}
              aria-label={user ? "My account" : "Log in"}
              onClick={() => go(user ? "Profile" : "Login")}
            >
              <UserRound />
              {user ? "My account" : "Log in"}
            </button>
          )}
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
              onClick={() => go(native ? "Explore" : "Home")}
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
            <small>{subtitle}</small>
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
          {portalPages.includes(page) && (
            <Portal key={page} admin={page === "Admin"} />
          )}
          {page === "app" &&
            (isRemoved(group) ? (
              <p className="panel">
                This app is no longer available in the store.
              </p>
            ) : app ? (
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
createRoot(document.getElementById("root")).render(<App />);
if (
  import.meta.env.PROD &&
  !navigator.userAgent.includes("TimeKeeperAndroid") &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("/sw.js");
