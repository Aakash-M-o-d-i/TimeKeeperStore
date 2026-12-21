import React, { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Inbox,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { accountRequest } from "./account";
import { useStore, systems, github } from "./store";
import { useFeed } from "./feed";
import "./portal.css";

const request = (action, values) => accountRequest("portal/" + action, values);
const fields = ({ name, repo, description, category, platforms }) => ({
  name,
  repo,
  description,
  category,
  platforms,
});
const date = (time) =>
  new Date(time).toLocaleString("en", {
    dateStyle: "medium",
    timeStyle: "short",
  });

function ListingForm({ admin, busy, submit, cancel }) {
  const [error, setError] = useState("");
  function send(e) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const platforms = values.getAll("platforms").join("");
    if (!platforms) return setError("Select at least one platform.");
    setError("");
    submit({ ...Object.fromEntries(values), platforms });
  }
  return (
    <form className="panel listingForm" onSubmit={send}>
      <h2>{admin ? "Add app" : "Submit app"}</h2>
      <p>
        {admin
          ? "Publishing adds this app to the catalog immediately."
          : "Your listing will go to the store admin for review. Only approved listings appear in the catalog."}
      </p>
      <label>
        App name
        <input required maxLength={80} name="name" placeholder="App name" />
      </label>
      <label>
        GitHub repository
        <input
          required
          maxLength={180}
          name="repo"
          placeholder="owner/repository or https://github.com/owner/repository"
        />
      </label>
      <label>
        Description
        <textarea
          required
          name="description"
          maxLength={4000}
          rows={6}
          placeholder="Describe the app, its main features and requirements in English."
        />
      </label>
      <label>
        Category
        <select name="category" defaultValue="Tools">
          {[
            "AI",
            "Privacy",
            "Networking",
            "Media",
            "Social",
            "Reading",
            "Tools",
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Supported platforms</legend>
        <div className="actions">
          {Object.entries(systems).map(([code, [name, Icon]]) => (
            <label key={code}>
              <input type="checkbox" name="platforms" value={code} />
              <Icon />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button disabled={busy} className="primary">
          <Check />
          {admin ? "Publish app" : "Send for review"}
        </button>
        <button disabled={busy} type="button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function RemoveApp({ app, onRemove, busy }) {
  const { updatePolicy } = useStore();
  const [confirm, ask] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (onRemove) return onRemove(fields(app));
    setSaving(true);
    try {
      updatePolicy(await request("admin/remove", fields(app)));
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }
  return (
    <div className="removal">
      {confirm && (
        <p>
          Remove <strong>{app.name}</strong> from the store for everyone? You
          can restore it from the Removed tab.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          disabled={busy || saving}
          className={confirm ? "primary" : ""}
          onClick={() => (confirm ? remove() : ask(true))}
        >
          <Trash2 />
          {confirm ? "Confirm removal" : "Remove from store"}
        </button>
        {confirm && (
          <button disabled={busy || saving} onClick={() => ask(false)}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function Inspection({ app, tab, admin, busy, change }) {
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState("");
  const review = (decision) =>
    change(
      "admin/review",
      { id: app.id, decision, reason },
      decision === "approve" ? "App published." : "Submission rejected.",
    );
  const status = admin ? tab : app.status;
  return (
    <section className="panel inspection">
      <small>{status === "Review queue" ? "Pending review" : status}</small>
      <h2>{app.name}</h2>
      <a href={github + app.repo} target="_blank" rel="noreferrer">
        {app.repo}
        <ExternalLink />
      </a>
      <div className="listingTags">
        {app.category && <strong>{app.category}</strong>}
        {[...app.platforms].map((code) => (
          <span key={code}>{systems[code]?.[0]}</span>
        ))}
      </div>
      {app.created && <small>Submitted {date(app.created)}</small>}
      {admin && app.authorName && (
        <small>
          By {app.authorName} · {app.authorEmail}
        </small>
      )}
      {app.reviewed && <small>Reviewed {date(app.reviewed)}</small>}
      {app.removed && <small>Removed {date(app.removed)}</small>}
      <h4>Description</h4>
      <p className="appDescription">
        {app.description || "No description provided."}
      </p>
      {app.reason && (
        <>
          <h4>Reason for rejection</h4>
          <p className="appDescription">{app.reason}</p>
        </>
      )}
      {admin &&
        status === "Review queue" &&
        (reject ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              review("reject");
            }}
          >
            <label>
              Reason for rejection
              <textarea
                required
                maxLength={500}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain what the publisher should change."
              />
            </label>
            <div className="actions">
              <button className="primary" disabled={!reason.trim() || busy}>
                Confirm rejection
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setReject(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => review("approve")}
            >
              <Check />
              Approve &amp; publish
            </button>
            <button disabled={busy} onClick={() => setReject(true)}>
              <X />
              Reject
            </button>
          </div>
        ))}
      {admin && status === "Published" && (
        <RemoveApp
          app={app}
          busy={busy}
          onRemove={(body) =>
            change("admin/remove", body, "App removed from the store.")
          }
        />
      )}
      {admin && status === "Removed" && (
        <div className="actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              change("admin/restore", { repo: app.repo }, "App restored.")
            }
          >
            <RotateCcw />
            Restore app
          </button>
        </div>
      )}
    </section>
  );
}

function Dashboard({ admin, remote = [] }) {
  const { apps, visible, updatePolicy } = useStore();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState(admin ? "Review queue" : "My submissions");
  const [selected, select] = useState(null);
  const [q, search] = useState("");
  const [limit, setLimit] = useState(40);
  const endpoint = admin ? "admin" : "mine";
  function switchTab(name) {
    setTab(name);
    select(null);
    search("");
    setLimit(40);
  }
  async function change(action = endpoint, body, notice = "") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await request(action, body);
      setData(result);
      if (admin) updatePolicy(result);
      if (adding) {
        setAdding(false);
        switchTab(admin ? "Published" : "My submissions");
      }
      setMessage(notice);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    change();
  }, []);
  const groups = {};
  if (data) {
    if (admin) {
      const approved = new Map(
        data.items
          .filter((a) => a.status === "Published")
          .map((a) => [a.repo.toLowerCase(), a]),
      );
      groups["Review queue"] = data.items
        .filter((a) => a.status === "Pending")
        .reverse();
      groups.Published = visible([...apps, ...remote]).map(
        (a) => approved.get(a.repo.toLowerCase()) || a,
      );
      groups.Removed = data.removedApps;
      groups.Rejected = data.items.filter((a) => a.status === "Rejected");
    } else groups["My submissions"] = data.items;
  }
  const rows = (groups[tab] || []).filter((a) =>
    [a.name, a.repo, a.authorName, a.authorEmail]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const keyFor = (a) => a.repo + ":" + a.id;
  const current =
    rows.slice(0, limit).find((a) => keyFor(a) === selected) || rows[0];
  return (
    <div className="portal">
      <div className="portalHeading">
        <h2>
          {admin ? (
            <>
              <ShieldCheck />
              App management
            </>
          ) : (
            "My submissions"
          )}
        </h2>
        {!adding && (
          <div className="actions">
            <button
              disabled={busy}
              aria-label="Refresh listings"
              onClick={() => change()}
            >
              <RefreshCw />
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                setError("");
                setMessage("");
                setAdding(true);
              }}
            >
              <Plus />
              {admin ? "Add app" : "Submit app"}
            </button>
          </div>
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {adding ? (
        <ListingForm
          admin={admin}
          busy={busy}
          submit={(body) =>
            change(
              admin ? "admin/add" : "submit",
              body,
              admin ? "App published." : "Submitted for review.",
            )
          }
          cancel={() => {
            setAdding(false);
            setError("");
          }}
        />
      ) : data ? (
        <>
          {admin && (
            <div className="tabs">
              {Object.entries(groups).map(([name, list]) => (
                <button
                  key={name}
                  aria-pressed={name === tab}
                  disabled={busy}
                  onClick={() => {
                    switchTab(name);
                    setError("");
                    setMessage("");
                  }}
                >
                  {name} · {list.length}
                </button>
              ))}
            </div>
          )}
          {groups[tab].length ? (
            <div className="reviewLayout">
              <section className="panel queue">
                <input
                  type="search"
                  value={q}
                  aria-label="Filter listings"
                  placeholder="Filter listings…"
                  onChange={(e) => {
                    search(e.target.value);
                    select(null);
                    setLimit(40);
                  }}
                />
                <div className="queueRows">
                  {rows.slice(0, limit).map((a) => (
                    <button
                      key={keyFor(a)}
                      aria-pressed={current === a}
                      disabled={busy}
                      onClick={() => {
                        select(keyFor(a));
                        setError("");
                        setMessage("");
                      }}
                    >
                      <strong>{a.name}</strong>
                      <small>{admin ? a.repo : a.status}</small>
                    </button>
                  ))}
                  {!rows.length && <p>No matching apps.</p>}
                  {rows.length > limit && (
                    <button onClick={() => setLimit(limit + 40)}>
                      Show more
                    </button>
                  )}
                </div>
              </section>
              {current && (
                <Inspection
                  key={tab + current.repo + current.id}
                  app={current}
                  tab={tab}
                  admin={admin}
                  busy={busy}
                  change={change}
                />
              )}
            </div>
          ) : (
            <div className="panel empty">
              <Inbox />
              <p>
                {admin
                  ? tab === "Review queue"
                    ? "No submissions are waiting for review."
                    : "No apps in this section."
                  : "Submit a GitHub app to start tracking its review here."}
              </p>
            </div>
          )}
        </>
      ) : (
        busy && <p>Loading listings…</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function AdminDashboard() {
  const remote = useFeed("Explore", "");
  return <Dashboard admin remote={remote} />;
}
export function Portal({ admin }) {
  const { user, go } = useStore();
  if (!admin) return <Dashboard />;
  if (user?.isAdmin) return <AdminDashboard />;
  return (
    <section className="panel">
      <h2>Super admin access required</h2>
      <p>Your account can submit apps for review.</p>
      <button className="primary" onClick={() => go("Submissions")}>
        My submissions
      </button>
    </section>
  );
}
