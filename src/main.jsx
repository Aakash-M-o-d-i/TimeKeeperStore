import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  TrendingUp,
  LayoutGrid,
  Rocket,
  Bookmark,
  FolderHeart,
  Download,
  Info,
  Settings,
  Search,
  ChevronDown,
  Moon,
  Sun,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Star,
  Tag,
  X,
  Sparkles,
  ExternalLink,
  MonitorSmartphone,
  Menu,
  Trash2,
  Check,
  Globe,
  Code2,
  Camera,
  Wrench,
  MessagesSquare,
  Play,
  ShieldCheck,
  NotebookPen,
  PackageOpen,
  ArrowLeft,
  Plus,
  Laptop,
  Smartphone,
} from "lucide-react";
import {
  FaAndroid,
  FaApple,
  FaLinux,
  FaWindows,
  FaGithub,
} from "react-icons/fa";
import "@fontsource-variable/inter/index.css";
import catalog from "./catalog.json";
import "./style.css";

const pages = {
  Discover: Compass,
  Trending: TrendingUp,
  "New releases": Rocket,
  Categories: LayoutGrid,
  "Saved apps": Bookmark,
  Collections: FolderHeart,
  Downloads: Download,
  Settings,
  About: Info,
};
const categories = {
  Utilities: Wrench,
  Productivity: NotebookPen,
  "Developer tools": Code2,
  Photography: Camera,
  Security: ShieldCheck,
  Browsers: Globe,
  Communication: MessagesSquare,
  Media: Play,
};
const systems = {
  A: ["Android", FaAndroid],
  W: ["Windows", FaWindows],
  M: ["macOS", FaApple],
  L: ["Linux", FaLinux],
};
const featured = ["localsend", "obsidian", "immich"];
const native = navigator.userAgent.includes("TimeKeeperAndroid");
const repoUrl = "https://github.com/";
let promptInstall;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstall = e;
});
const stars = (n) => (n >= 1000 ? +(n / 1000).toFixed(1) + "k" : n);
function useStored(key, initial) {
  const [value, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      console.warn(
        "Local storage unavailable. Changes will last for this session only.",
      );
    }
  }, [key, value]);
  return [value, set];
}
function Platforms({ app }) {
  return (
    <span className="systems">
      {[...app.platforms].map((code) => {
        const [name, Icon] = systems[code];
        return (
          <span key={name} title={name}>
            <Icon aria-label={name} />
          </span>
        );
      })}
    </span>
  );
}
function Logo({ app }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <FaGithub className="logo" />;
  return (
    <img
      onError={() => setFailed(true)}
      className="logo"
      src={app.remote ? app.avatar : "/icons/" + app.id + ".png"}
      alt=""
    />
  );
}
function Dialog({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  );
}
async function github(path, signal) {
  const res = await fetch("https://api.github.com/" + path, { signal });
  if (!res.ok) throw Error("GitHub " + res.status);
  return res.json();
}
function Details({ app, save, collect, record, platform }) {
  const [releases, setReleases] = useState(app.release ? [app.release] : []);
  const [status, setStatus] = useState("Checking GitHub…");
  const [version, choose] = useState(0);
  const [filter, setFilter] = useState(app.remote ? "" : platform);
  useEffect(() => {
    const control = new AbortController();
    github("repos/" + app.repo + "/releases?per_page=10", control.signal)
      .then((data) => {
        const list = data
          .filter((r) => !r.draft)
          .sort((a, b) => Number(a.prerelease) - Number(b.prerelease))
          .map((r) => ({
            tag: r.tag_name,
            date: r.published_at?.slice(0, 10),
            url: r.html_url,
            files: r.assets.map((a) => a.name),
            preview: r.prerelease,
          }));
        if (list.length) {
          setReleases(list);
          setStatus("From GitHub");
        } else
          setStatus(app.release ? "Bundled release" : "No releases published.");
      })
      .catch(() =>
        setStatus(
          app.release
            ? "GitHub unavailable · Bundled release"
            : "GitHub unavailable. Check releases on GitHub.",
        ),
      );
    return () => control.abort();
  }, [app]);
  const release = releases[version];
  const patterns = {
    A: /\.apk$/i,
    W: /\.(exe|msi|msix)$|(?:^|[-_.])win(dows)?[-.].*zip$/i,
    M: /\.(dmg|pkg)$|(mac|darwin).*\.(zip|gz)$/i,
    L: /\.(deb|rpm|appimage|flatpak)$|linux.*\.(xz|gz|zip)$/i,
  };
  const files = release?.files.filter(
    (f) => !filter || patterns[filter].test(f),
  );
  const fileHref = (name) =>
    repoUrl +
    app.repo +
    "/releases/download/" +
    encodeURIComponent(release.tag) +
    "/" +
    encodeURIComponent(name);
  return (
    <>
      <div className="row">
        <Logo app={app} />
        <div>
          <h2>{app.name}</h2>
          <a className="link" href={repoUrl + app.repo}>
            <FaGithub /> {app.repo} <ExternalLink size={13} />
          </a>
        </div>
      </div>
      <p>{app.description}</p>
      <div className="row">
        <span className="rating">
          <Star />
          {stars(app.stars)}
        </span>
        <Platforms app={app} />
        {save}
        <button onClick={collect}>
          <FolderHeart /> Collect
        </button>
      </div>
      <hr />
      <h3>Releases</h3>
      <p className="small">{status}</p>
      {release && (
        <>
          <div className="row filters">
            <select
              aria-label="Release"
              value={version}
              onChange={(e) => choose(+e.target.value)}
            >
              {releases.map((r, i) => (
                <option key={r.tag} value={i}>
                  {r.tag} {r.preview ? "(pre-release)" : ""} · {r.date}
                </option>
              ))}
            </select>
            <PlatformSelect value={filter} onChange={setFilter} />
          </div>
          <div className="files">
            {files.map((name) => {
              const url = fileHref(name);
              return (
                <a
                  href={url}
                  key={name}
                  onClick={() => record({ name, url, app: app.name })}
                >
                  <Download size={17} />
                  {name}
                </a>
              );
            })}
            {!files.length && (
              <p>No matching files. Try another release or platform.</p>
            )}
          </div>
        </>
      )}
      <a
        className="link"
        href={release?.url || repoUrl + app.repo + "/releases"}
      >
        View on GitHub <ExternalLink size={15} />
      </a>
    </>
  );
}
function PlatformSelect({ value, onChange }) {
  return (
    <label className={"platform " + (value ? "selected" : "")}>
      <MonitorSmartphone size={18} />
      {systems[value]?.[0] || "All platforms"}
      <ChevronDown size={16} />
      <select
        aria-label="Platform"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All platforms</option>
        {Object.entries(systems).map(([key, [name]]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Store() {
  const [page, setPage] = useState("Discover");
  const [group, setGroup] = useState("");
  const [drawer, toggle] = useState(false);
  const [query, search] = useState("");
  const [platform, setPlatform] = useStored("platform", "");
  const [dark, setDark] = useStored("dark", false);
  const [saved, setSaved] = useStored("saved", []);
  const [collections, setCollections] = useStored("collections", []);
  const [downloads, setDownloads] = useStored("downloads", []);
  const [modal, show] = useState(null);
  const [slide, move] = useState(0);
  const [remote, setRemote] = useState(null);
  const input = useRef();
  const term = query.trim().toLowerCase();
  useEffect(() => {
    function shortcuts(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        input.current.focus();
      }
      if (e.key === "Escape") toggle(false);
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    setRemote(null);
    if (!term) return;
    const control = new AbortController();
    const timer = setTimeout(() => {
      github(
        "search/repositories?per_page=12&q=" +
          encodeURIComponent(term + " archived:false"),
        control.signal,
      )
        .then(({ items }) => {
          if (!control.signal.aborted)
            setRemote(
              items.map((r) => ({
                id: r.full_name,
                repo: r.full_name,
                name: r.name,
                description: r.description,
                stars: r.stargazers_count,
                avatar: r.owner.avatar_url,
                remote: true,
                platforms: "",
              })),
            );
        })
        .catch(() => {
          if (!control.signal.aborted) setRemote(false);
        });
    }, 600);
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [term]);
  function go(name, detail = "") {
    setPage(name);
    toggle(false);
    setGroup(detail);
    search("");
    show(null);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    window.storeBack = () => {
      if (modal) show(null);
      else if (drawer) toggle(false);
      else if (term) search("");
      else if (group) go(page);
      else if (page !== "Discover") go("Discover");
      else return false;
      return true;
    };
    return () => {
      delete window.storeBack;
    };
  });
  function nav(name) {
    const Icon = pages[name];
    return (
      <button
        key={name}
        className={!term && page === name ? "active" : ""}
        onClick={() => go(name)}
      >
        <Icon />
        {name}
      </button>
    );
  }
  function bookmark(app) {
    const on = saved.some((a) => a.id === app.id);
    const label = (on ? "Unsave " : "Save ") + app.name;
    return (
      <button
        title={label}
        aria-label={label}
        className={"bookmark " + (on ? "marked" : "")}
        onClick={() =>
          setSaved(on ? saved.filter((a) => a.id !== app.id) : [app, ...saved])
        }
      >
        <Bookmark fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  function card(app) {
    return (
      <div key={app.id} className="card">
        <button className="cardBody" onClick={() => show({ app })}>
          <span className="row">
            <Logo app={app} />
            <span className="identity">
              <strong>{app.name}</strong>
              <small>{app.repo.split("/")[0]}</small>
            </span>
          </span>
          <span className="description">{app.description || app.repo}</span>
          <span className="meta">
            <span className="rating">
              <Star />
              {stars(app.stars)}
            </span>
            {app.release && (
              <span className="version">
                <Tag size={14} />
                {app.release.tag.replace(/^([a-z]+-)?v?(?=\d)/i, "v")}
              </span>
            )}
            <Platforms app={app} />
          </span>
        </button>
        {bookmark(app)}
      </div>
    );
  }
  function grid(list) {
    return list.length ? (
      <div className="grid">{list.map(card)}</div>
    ) : (
      <div className="empty">
        <PackageOpen size={34} />
        <p>
          {platform
            ? "No matching apps for this platform."
            : term
              ? "No matching apps in the catalog."
              : page === "Saved apps"
                ? "Use the bookmark on an app to save it here."
                : "Open an app and choose Collect to add it here."}
        </p>
      </div>
    );
  }
  const matches = (a) => !platform || a.platforms.includes(platform);
  const apps = catalog.filter(matches);
  const recent = [...apps].sort((a, b) =>
    b.release.date.localeCompare(a.release.date),
  );
  const highlights = apps.filter((a) => featured.includes(a.id));
  const hero = highlights[slide % highlights.length];
  function heading(name) {
    const Icon = pages[name];
    return (
      <div className="heading">
        <h2>
          <Icon />
          {name === "Trending" ? "Trending now" : name}
        </h2>
        <button className="link" onClick={() => go(name)}>
          View all <ArrowRight size={16} />
        </button>
      </div>
    );
  }
  async function install() {
    if (promptInstall) {
      await promptInstall.prompt();
      promptInstall = null;
    } else show({ install: true });
  }
  const collection = collections.find((c) => c.name === group);
  function content() {
    if (term)
      return (
        <>
          <h2>Search results</h2>
          {grid(
            apps.filter((a) =>
              [a.name, a.repo, a.description, a.category]
                .join(" ")
                .toLowerCase()
                .includes(term),
            ),
          )}
          <h2>
            <FaGithub /> GitHub repositories
          </h2>
          <p>
            {remote === false
              ? "GitHub search unavailable. Try again later."
              : !remote
                ? "Searching GitHub…"
                : remote.length
                  ? "Unfiltered results from GitHub. Check releases for platform support."
                  : "No repositories found."}
          </p>
          {remote?.length > 0 && grid(remote)}
        </>
      );
    switch (page) {
      case "Discover":
        return (
          <>
            <section className={"hero " + hero.id}>
              <div className="art" />
              <span className="badge">
                <Sparkles size={16} fill="currentColor" />
                Featured app
              </span>
              <h1>
                <Logo app={hero} />
                {hero.name}
              </h1>
              <p>{hero.description}</p>
              <div className="row">
                <button className="primary" onClick={() => show({ app: hero })}>
                  View app <ArrowRight size={18} />
                </button>
                {bookmark(hero)}
              </div>
              {highlights.length > 1 && (
                <>
                  <div className="dots">
                    {highlights.map((a, i) => (
                      <button
                        key={a.id}
                        aria-label={"Feature " + a.name}
                        className={a === hero ? "chosen" : ""}
                        onClick={() => move(i)}
                      />
                    ))}
                  </div>
                  <div className="arrows">
                    <button
                      aria-label="Previous app"
                      onClick={() =>
                        move(
                          (slide + highlights.length - 1) % highlights.length,
                        )
                      }
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      aria-label="Next app"
                      onClick={() => move((slide + 1) % highlights.length)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </>
              )}
            </section>
            {heading("Trending")}
            {grid(apps.filter((a) => a !== hero).slice(0, 6))}
            {heading("New releases")}
            {grid(recent.slice(0, 6))}
          </>
        );
      case "Trending":
        return grid(apps);
      case "New releases":
        return grid(recent);
      case "Saved apps":
        return grid(saved.filter((a) => a.remote || matches(a)));
      case "Categories":
        return group ? (
          grid(apps.filter((a) => a.category === group))
        ) : (
          <div className="grid">
            {Object.entries(categories).map(([name, Icon]) => (
              <button
                className="tile"
                key={name}
                onClick={() => go(page, name)}
              >
                <Icon />
                {name}
                <small>{apps.filter((a) => a.category === name).length}</small>
              </button>
            ))}
          </div>
        );
      case "Collections":
        return collection ? (
          <>
            {grid(collection.apps.filter((a) => a.remote || matches(a)))}
            <button
              className="danger"
              onClick={() => {
                if (confirm("Delete this collection?")) {
                  setCollections(collections.filter((c) => c !== collection));
                  go(page);
                }
              }}
            >
              <Trash2 /> Delete collection
            </button>
          </>
        ) : (
          <>
            <button className="primary" onClick={() => show({ collect: true })}>
              <Plus />
              New collection
            </button>
            <div className="grid">
              {collections.map((c) => (
                <button
                  className="tile"
                  key={c.name}
                  onClick={() => go(page, c.name)}
                >
                  <FolderHeart />
                  {c.name}
                  <small>{c.apps.length}</small>
                </button>
              ))}
            </div>
          </>
        );
      case "Downloads":
        return (
          <>
            <p>
              Files requested from GitHub on this device. Check your browser for
              completion.
            </p>
            <div className="files">
              {downloads.map((d) => (
                <a key={d.url} href={d.url}>
                  <Download />
                  {d.app} · {d.name}
                </a>
              ))}
            </div>
            {downloads.length ? (
              <button className="danger" onClick={() => setDownloads([])}>
                Clear history
              </button>
            ) : (
              <p>No downloads yet.</p>
            )}
          </>
        );
      case "Settings":
        return (
          <>
            <p>Default catalog platform</p>
            <PlatformSelect value={platform} onChange={setPlatform} />
            <p>Appearance</p>
            <button className="tile" onClick={() => setDark(!dark)}>
              {dark ? <Sun /> : <Moon />}Switch to {dark ? "light" : "dark"}{" "}
              mode
            </button>
          </>
        );
      case "About":
        return (
          <>
            <h2>Time Keeper Store</h2>
            <p>
              Discover software and download releases from GitHub. Trending is a
              curated selection. Stars and release dates in the catalog are
              snapshots. Open an app to check for current releases.
            </p>
            <p>
              Review the publisher and release notes before installing. Files
              come from third-party projects. Saved apps, collections and
              download history stay on this device.
            </p>
            <p>Search queries are sent to GitHub for additional results.</p>
            <a className="link" href={repoUrl + "komi-store/komi-store"}>
              Inspired by Komi Store <ExternalLink />
            </a>
          </>
        );
    }
  }
  return (
    <>
      {drawer && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={drawer ? "open" : ""}>
        <button className="brand" onClick={() => go("Discover")}>
          <img src="/icon-192.png" alt="" />
          <span>
            Time Keeper <b>Store</b>
          </span>
        </button>
        <nav>
          {Object.keys(pages).slice(0, 4).map(nav)}
          <hr />
          <h4>My library</h4>
          {Object.keys(pages).slice(4, 7).map(nav)}
        </nav>
        <footer>
          {nav("Settings")}
          {nav("About")}
          <div className="palette" />
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <button className="mobile title" onClick={() => go("Discover")}>
            <img src="/icon-192.png" alt="" />
            Time Keeper Store
          </button>
          <div className="search">
            <Search />
            <input
              type="search"
              ref={input}
              placeholder="Search apps or GitHub repos..."
              aria-label="Search"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                window.scrollTo(0, 0);
              }}
            />
            {!query && <kbd>Ctrl K</kbd>}
          </div>
          <PlatformSelect value={platform} onChange={setPlatform} />
          <button
            className="theme"
            aria-label="Toggle theme"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          {!native && !matchMedia("(display-mode: standalone)").matches && (
            <button
              aria-label="Install app"
              className="primary install"
              onClick={install}
            >
              <Download /> <span>Install app</span>
            </button>
          )}
        </header>
        <div className="body">
          {!term && page !== "Discover" && (
            <h1>
              {group && (
                <button aria-label="Back" onClick={() => go(page)}>
                  <ArrowLeft />
                </button>
              )}
              {group || page}
            </h1>
          )}
          {content()}
        </div>
      </main>
      {modal && (
        <Dialog close={() => show(null)}>
          {modal.install ? (
            <>
              <h2>Install Time Keeper Store</h2>
              <h3>
                <Laptop />
                Desktop
              </h3>
              <p>
                Open this site in Chrome or Edge and choose Install from the
                address bar or browser menu.
              </p>
              <h3>
                <Smartphone />
                Mobile
              </h3>
              <p>
                In Chrome on Android, open the menu and select Add to Home
                screen. On iPhone, open Safari, tap Share and choose Add to Home
                Screen.
              </p>
            </>
          ) : modal.collect ? (
            <>
              <h2>
                {modal.app ? "Collect " + modal.app.name : "New collection"}
              </h2>
              {modal.app &&
                collections.map((c) => {
                  const has = c.apps.some((a) => a.id === modal.app.id);
                  return (
                    <button
                      key={c.name}
                      className="tile"
                      onClick={() =>
                        setCollections(
                          collections.map((item) =>
                            item !== c
                              ? item
                              : {
                                  ...c,
                                  apps: has
                                    ? c.apps.filter(
                                        (a) => a.id !== modal.app.id,
                                      )
                                    : [modal.app, ...c.apps],
                                },
                          ),
                        )
                      }
                    >
                      {has ? <Check /> : <Plus />}
                      {c.name}
                    </button>
                  );
                })}
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = e.target.elements.title.value.trim();
                  if (!name || collections.some((c) => c.name === name)) {
                    e.target.elements.title.setCustomValidity(
                      "Enter a new collection name",
                    );
                    e.target.reportValidity();
                    return;
                  }
                  setCollections([
                    ...collections,
                    { name, apps: modal.app ? [modal.app] : [] },
                  ]);
                  show(null);
                }}
              >
                <input
                  required
                  name="title"
                  maxLength="40"
                  placeholder="Collection name"
                  onChange={(e) => e.target.setCustomValidity("")}
                />
                <button className="primary">Create</button>
              </form>
            </>
          ) : (
            <Details
              app={modal.app}
              save={bookmark(modal.app)}
              collect={() => show({ ...modal, collect: true })}
              platform={platform}
              record={(file) =>
                setDownloads(
                  [file, ...downloads.filter((f) => f.url !== file.url)].slice(
                    0,
                    100,
                  ),
                )
              }
            />
          )}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<Store />);
if (import.meta.env.PROD && !native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
