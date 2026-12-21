import { RemoveApp } from "./portal";
import { englishCopy } from "./english";
import React, { useState } from "react";
import Markdown from "react-markdown";
import {
  ChevronDown,
  ExternalLink,
  Download,
  FolderHeart,
  Share2,
  Ellipsis,
  Star,
  GitFork,
  CircleDot,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import {
  useGithub,
  useStore,
  github,
  PlatformSelect,
  Logo,
  Tabs,
  number,
} from "./store";
import { HeartButton } from "./discover";

const patterns = {
  A: /\.apk$/i,
  W: /\.(exe|msi|msix)$|(?:^|[-_.])win(dows)?[-.].*zip$/i,
  M: /\.(dmg|pkg)$|(mac|darwin|osx).*\.(zip|gz|tgz)$/i,
  L: /\.(deb|rpm|appimage|flatpak)$|linux.*\.(xz|gz|zip|zst|tgz)$/i,
};
export function releaseFromGithub(r) {
  return {
    tag: r.tag_name,
    date: r.published_at?.slice(0, 10),
    url: r.html_url,
    files: r.assets.map((a) => a.name),
    preview: r.prerelease,
    notes: r.body,
    sizes: Object.fromEntries(r.assets.map((a) => [a.name, a.size])),
  };
}
function Text({ children }) {
  return (
    <div className="markdown">
      <Markdown
        skipHtml
        allowedElements={[
          "p",
          "em",
          "strong",
          "code",
          "pre",
          "ul",
          "li",
          "ol",
          "h1",
          "h2",
          "h3",
          "h4",
          "blockquote",
          "br",
          "a",
        ]}
        components={{
          a: ({ href, children }) =>
            href?.startsWith("https://") ? (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
        }}
      >
        {englishCopy(
          children,
          "English text is unavailable. Open GitHub to read the original.",
        )}
      </Markdown>
    </div>
  );
}
function RepoContent({ app, tab, release }) {
  const path = "repos/" + app.repo + "/";
  const readme = useGithub(tab === "About" ? path + "readme" : null, true);
  const items = useGithub(
    tab === "Issues"
      ? path + "issues"
      : tab === "Pull requests"
        ? path + "pulls"
        : null,
  );
  if (tab === "About")
    return (
      <>
        <h2>About this app</h2>
        {app.license && app.license !== "NOASSERTION" && (
          <p>License · {app.license}</p>
        )}
        <Text>{readme.data || app.description}</Text>
        <a href={github + app.repo + "#readme"}>
          Read on GitHub <ExternalLink />
        </a>
      </>
    );
  if (tab === "Release notes")
    return (
      <>
        <h2>{release?.tag}</h2>
        <Text>{release?.notes || "No release notes available."}</Text>
      </>
    );
  const rows = items.data?.filter((r) => tab !== "Issues" || !r.pull_request);
  return items.error ? (
    <p>GitHub unavailable. Try again later.</p>
  ) : !rows ? (
    <p>Loading…</p>
  ) : rows.length ? (
    rows.map((item) => (
      <a key={item.id} className="file" href={item.html_url}>
        #{item.number} {englishCopy(item.title, "View on GitHub")}{" "}
        <ExternalLink />
      </a>
    ))
  ) : (
    <p>No open {tab.toLowerCase()} found.</p>
  );
}
export function Details({ app }) {
  const { platform, show, go, record, share, user } = useStore();
  const [tab, setTab] = useState("About");
  const [version, choose] = useState(0);
  const [filter, setFilter] = useState(
    app.platforms.includes(platform) ? platform : "",
  );
  const { data, error } = useGithub(
    "repos/" + app.repo + "/releases?per_page=10",
  );
  const list = data
    ?.filter((r) => !r.draft)
    .sort((a, b) => Number(a.prerelease) - Number(b.prerelease))
    .map(releaseFromGithub);
  const releases = list?.length ? list : app.release ? [app.release] : [];
  const release = releases[version] || releases[0];
  const owner = app.repo.split("/")[0];
  const files = release?.files.filter(
    (name) => !filter || patterns[filter].test(name),
  );
  const [expanded, setExpanded] = useState(false);
  const target = github + app.repo;
  const status = error
    ? app.release
      ? "GitHub unavailable · Bundled release"
      : "GitHub unavailable. Check releases on GitHub."
    : !data
      ? "Checking GitHub…"
      : list.length
        ? "From GitHub"
        : app.release
          ? "Bundled release"
          : "No releases published.";
  return (
    <div className="details">
      <section className="panel">
        <div className="identity">
          <Logo app={app} />
          <div className="name">
            <h2>{app.name}</h2>
            <button className="owner" onClick={() => go("developer", owner)}>
              @{owner}
            </button>
          </div>
          <HeartButton app={app} />
          <button
            aria-label="Repository actions"
            onClick={() => show({ actions: app })}
          >
            <Ellipsis />
          </button>
        </div>
        <p className="appDescription">
          {englishCopy(app.description, app.repo)}
        </p>
        <div className="actions">
          <button onClick={() => show({ collect: app })}>
            <FolderHeart /> Collect
          </button>
          <button onClick={() => share(app)}>
            <Share2 />
            Share
          </button>
          <a href={target}>
            <FaGithub />
            GitHub <ExternalLink />
          </a>
        </div>
        {user?.isAdmin && <RemoveApp app={app} />}
        <button
          className="primary release"
          disabled={!release}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <Download />
          {release ? "Download " + release.tag : "Release files"}{" "}
          <ChevronDown />
        </button>
        <small role="status">{status}</small>
        {expanded && release && (
          <div className="picker">
            <div className="row">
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
                const url =
                  target +
                  "/releases/download/" +
                  encodeURIComponent(release.tag) +
                  "/" +
                  encodeURIComponent(name);
                return (
                  <a
                    key={name}
                    href={url}
                    className="file"
                    onClick={() =>
                      record({
                        name,
                        url,
                        app: app.name,
                        repo: app.repo,
                        tag: release.tag,
                      })
                    }
                  >
                    <Download />
                    <span>{name}</span>
                    {release.sizes?.[name] > 0 && (
                      <small>
                        {(release.sizes[name] / 1048576).toFixed(1)} MB
                      </small>
                    )}
                  </a>
                );
              })}
              {!files.length && (
                <p>No matching files. Try another release or platform.</p>
              )}
            </div>
          </div>
        )}
        <a className="source" href={release?.url || target + "/releases"}>
          View releases on GitHub <ExternalLink />
        </a>
      </section>
      <div className="metrics">
        {[
          [Star, "Stars", app.stars],
          [GitFork, "Forks", app.forks],
          [CircleDot, "Issues", app.issues],
        ].map(([Icon, label, value]) => (
          <div className="panel" key={label}>
            <small>
              <Icon />
              {label}
            </small>
            <strong>{number(value)}</strong>
          </div>
        ))}
      </div>
      <Tabs
        value={tab}
        options={["About", "Release notes", "Issues", "Pull requests"]}
        onChange={setTab}
      />
      <section className="panel">
        <RepoContent app={app} tab={tab} release={release} />
      </section>
    </div>
  );
}
