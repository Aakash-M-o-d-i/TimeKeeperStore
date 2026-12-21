import { AccountPanel } from "./account";
import React, { useState } from "react";
import {
  Download,
  Trash2,
  FolderHeart,
  Plus,
  Check,
  EyeOff,
  Eye,
  Share2,
  ExternalLink,
  ChevronRight,
  Heart,
  Settings,
  History,
} from "lucide-react";
import {
  useStore,
  Dialog,
  Tabs,
  github,
  catalog,
  native,
  useGithub,
} from "./store";
import { Grid } from "./discover";
export const libraryTabs = [
  "Favorites",
  "Collections",
  "Downloads",
  "Recently viewed",
  "Updates",
  "Hidden",
];
function UpdateRow({ file }) {
  const { go } = useStore();
  const { data, error } = useGithub("repos/" + file.repo + "/releases/latest");
  const tag = data?.tag_name;
  return (
    <button className="file" onClick={() => go("app", file.repo)}>
      <span>
        {file.app}
        <small>{file.tag}</small>
      </span>
      {error
        ? "Unavailable"
        : !tag
          ? "Checking…"
          : tag === file.tag
            ? "Latest release"
            : "Latest: " + tag}
      <ChevronRight />
    </button>
  );
}
function Updates({ downloads }) {
  const entries = downloads.filter(
    (file, i) =>
      file.repo &&
      file.tag &&
      downloads.findIndex((d) => d.repo === file.repo) === i,
  );
  const [count, check] = useState(0);
  return (
    <section className="panel">
      <h2>Check for updates</h2>
      <p>
        Compare your last download requests with the latest stable GitHub
        releases. The browser cannot see which versions are installed.
      </p>
      {entries.slice(0, count).map((file) => (
        <UpdateRow key={file.repo} file={file} />
      ))}
      {count < entries.length ? (
        <button className="action" onClick={() => check(count + 10)}>
          Check {Math.min(10, entries.length - count)}{" "}
          {entries.length - count === 1 ? "repository" : "repositories"}
        </button>
      ) : (
        !entries.length && <p>Download a release to start tracking versions.</p>
      )}
    </section>
  );
}
export function Library() {
  const {
    saved,
    visible,
    collections,
    setCollections,
    downloads,
    setDownloads,
    viewed,
    setViewed,
    hidden,
    setHidden,
    go,
    show,
    group,
    tab,
    setTab,
  } = useStore();
  const collection = collections.find((c) => c.name === group);
  if (collection)
    return (
      <>
        <div className="sectionTitle">
          <h2>{collection.name}</h2>
          <button
            onClick={() => {
              if (confirm("Delete this collection?")) {
                setCollections(collections.filter((c) => c !== collection));
                go("Library");
              }
            }}
          >
            <Trash2 /> Delete collection
          </button>
        </div>
        <Grid
          apps={collection.apps}
          empty="Open an app and select Collect to add it here."
        />
      </>
    );
  return (
    <>
      <Tabs options={libraryTabs} value={tab} onChange={setTab} />
      {tab === "Favorites" && (
        <Grid apps={saved} empty="Use the heart on an app to save it here." />
      )}
      {tab === "Collections" && (
        <>
          <button className="primary" onClick={() => show({ collect: true })}>
            <Plus /> New collection
          </button>
          <div className="grid groups">
            {collections.map((c) => (
              <button
                key={c.name}
                className="panel"
                onClick={() => go("Library", c.name)}
              >
                <FolderHeart />
                {c.name}
                <small>{visible(c.apps).length}</small>
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      )}
      {tab === "Downloads" && (
        <section className="panel">
          <h2>Download history</h2>
          <p>
            Files requested on this device. Your browser handles download
            completion.
          </p>
          {downloads.map((d) => (
            <a key={d.url} href={d.url} className="file">
              <Download />
              <span>
                {d.app} · {d.name}
              </span>
            </a>
          ))}
          {downloads.length ? (
            <button className="action" onClick={() => setDownloads([])}>
              Clear history
            </button>
          ) : (
            <p>No downloads yet.</p>
          )}
        </section>
      )}
      {tab === "Recently viewed" && (
        <>
          {!!viewed.length && (
            <button className="action" onClick={() => setViewed([])}>
              Clear history
            </button>
          )}
          <Grid apps={viewed} empty="Apps you open will appear here." />
        </>
      )}
      {tab === "Updates" && <Updates downloads={downloads} />}
      {tab === "Hidden" && (
        <section className="panel">
          {hidden.length ? (
            hidden.map((id) => (
              <button
                className="file"
                key={id}
                onClick={() => setHidden(hidden.filter((x) => x !== id))}
              >
                <Eye />
                Show {catalog.find((a) => a.id === id)?.name || id}
              </button>
            ))
          ) : (
            <p>No hidden repositories.</p>
          )}
        </section>
      )}
    </>
  );
}
let installEvent;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
});
export function Profile() {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    paper,
    setPaper,
    go,
    show,
    setTab,
    saved,
    collections,
    downloads,
    viewed,
  } = useStore();
  return (
    <div className="profile">
      <AccountPanel />
      <section className="panel">
        <h2>My library</h2>
        {[
          [Heart, saved],
          [FolderHeart, collections],
          [Download, downloads],
          [History, viewed],
        ].map(([Icon, list], index) => (
          <button
            key={index}
            className="file"
            onClick={() => {
              setTab(libraryTabs[index]);
              go("Library");
            }}
          >
            <Icon />
            <span>{libraryTabs[index]}</span>
            {list.length}
            <ChevronRight />
          </button>
        ))}
      </section>
      <section className="panel">
        <h2>
          <Settings /> Appearance
        </h2>
        <h3>Theme</h3>
        <Tabs
          options={["Manga", "Classic"]}
          value={theme}
          onChange={setTheme}
        />
        <h3>Paper</h3>
        <Tabs
          options={["Day", "Night", "Nord", "System"]}
          value={paper}
          onChange={setPaper}
        />
        <h3>Accent color</h3>
        <div className="actions">
          {["Crimson", "Cobalt", "Sun", "Frost", "Mono"].map((color) => (
            <button
              className={"swatch " + color}
              key={color}
              aria-pressed={accent === color}
              onClick={() => setAccent(color)}
            >
              <span />
              {color}
              {accent === color && <Check />}
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>About Time Keeper Store</h2>
        <p>
          Browse GitHub releases. Favorites, collections and history stay on
          this device. Searches and repository requests go to GitHub.
        </p>
        <p>
          Explore and charts use Komi Store’s public feeds, with a local catalog
          for offline browsing. Trending falls back to average daily downloads.
          Popular ranks by stars. Check publisher details and file checksums
          before installing.
        </p>
        <div className="actions">
          {!native && !matchMedia("(display-mode: standalone)").matches && (
            <button
              className="primary"
              onClick={async () => {
                if (installEvent) {
                  await installEvent.prompt();
                  installEvent = null;
                } else show({ install: true });
              }}
            >
              <Download /> Install app
            </button>
          )}
          <a href={github + "Aakash-M-o-d-i/TimeKeeperStore"}>
            Source <ExternalLink />
          </a>
          <a href={github + "komi-store/komi-store"}>
            Komi Store <ExternalLink />
          </a>
          <button onClick={() => show({ license: true })}>Licenses</button>
        </div>
      </section>
    </div>
  );
}
function Collect({ app }) {
  const { collections, setCollections, show } = useStore();
  return (
    <>
      <h2>{app ? "Collect " + app.name : "New collection"}</h2>
      {app &&
        collections.map((c) => {
          const has = c.apps.some((a) => a.id === app.id);
          return (
            <button
              key={c.name}
              className="file"
              aria-pressed={has}
              onClick={() =>
                setCollections(
                  collections.map((item) =>
                    item !== c
                      ? item
                      : {
                          ...c,
                          apps: has
                            ? c.apps.filter((a) => a.id !== app.id)
                            : [app, ...c.apps],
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
          const field = e.target.elements.title;
          const name = field.value.trim();
          if (!name || collections.some((c) => c.name === name)) {
            field.setCustomValidity("Enter a new collection name");
            field.reportValidity();
            return;
          }
          setCollections([...collections, { name, apps: app ? [app] : [] }]);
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
  );
}
function Notices() {
  const [text, set] = useState("");
  React.useEffect(() => {
    Promise.all(
      ["/notices.txt", "/komi-license.txt"].map((url) =>
        fetch(url).then((r) => r.text()),
      ),
    ).then((parts) => set(parts.join("\n")));
  }, []);
  return <pre>{text}</pre>;
}
export function Overlay() {
  const { modal, show, share, viewed, setViewed, setHidden, hidden } =
    useStore();
  const app = modal.actions;
  const seen = app && viewed.some((a) => a.id === app.id);
  return (
    <Dialog>
      {app ? (
        <>
          <h2>{app.name}</h2>
          <button className="file" onClick={() => share(app)}>
            <Share2 /> Share repository
          </button>
          <a className="file" href={github + app.repo}>
            <ExternalLink />
            Open on GitHub
          </a>
          <button className="file" onClick={() => show({ collect: app })}>
            <FolderHeart />
            Collect
          </button>
          <button
            className="file"
            onClick={() => {
              setViewed(
                seen ? viewed.filter((a) => a.id !== app.id) : [app, ...viewed],
              );
              show(null);
            }}
          >
            <Eye />
            {seen ? "Mark as unseen" : "Mark as seen"}
          </button>
          <button
            className="file"
            onClick={() => {
              setHidden(
                hidden.includes(app.id)
                  ? hidden.filter((id) => id !== app.id)
                  : [app.id, ...hidden],
              );
              show(null);
            }}
          >
            <EyeOff />
            {hidden.includes(app.id) ? "Show repository" : "Hide repository"}
          </button>
        </>
      ) : modal.install ? (
        <>
          <h2>Install Time Keeper Store</h2>
          <p>
            In Chrome or Edge, choose Install from the address bar or browser
            menu. On iPhone, open Safari and use Share → Add to Home Screen.
          </p>
        </>
      ) : modal.license ? (
        <Notices />
      ) : modal.share ? (
        <>
          <h2>Share repository</h2>
          <input
            aria-label="Repository URL"
            value={modal.share}
            readOnly
            onFocus={(e) => e.target.select()}
          />
        </>
      ) : (
        <Collect app={modal.collect === true ? null : modal.collect} />
      )}
    </Dialog>
  );
}
