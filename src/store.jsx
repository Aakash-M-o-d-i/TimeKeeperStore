import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { FaAndroid, FaWindows, FaApple, FaLinux } from "react-icons/fa";
import { MonitorSmartphone, X, ChevronDown } from "lucide-react";
import catalog from "./catalog.json";
export { catalog };
export const systems = {
  A: ["Android", FaAndroid],
  W: ["Windows", FaWindows],
  M: ["macOS", FaApple],
  L: ["Linux", FaLinux],
};
export const platforms = {
  "": ["All platforms", MonitorSmartphone],
  ...systems,
};
export const native = navigator.userAgent.includes("TimeKeeperAndroid");
export const github = "https://github.com/";
export const store = createContext(null);
export const useStore = () => useContext(store);
export const number = (n) =>
  n == null
    ? "—"
    : Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 })
        .format(n)
        .toLowerCase();
export function elapsed(date) {
  if (!date) return "";
  const days = Math.floor((Date.now() - Date.parse(date)) / 86400000);
  if (days < 0) return date.slice(0, 10);
  return days === 0
    ? "Today"
    : days < 30
      ? days + "d ago"
      : days < 365
        ? Math.floor(days / 30) + "mo ago"
        : Math.floor(days / 365) + "y ago";
}
export function useStored(key, initial) {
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
      console.warn("Storage unavailable. Changes only last for this session.");
    }
  }, [key, value]);
  return [value, set];
}
export function useGithub(path, raw = false) {
  const [state, set] = useState({});
  useEffect(() => {
    if (!path) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    fetch("https://api.github.com/" + path, {
      signal: controller.signal,
      headers: {
        Accept: raw
          ? "application/vnd.github.raw+json"
          : "application/vnd.github+json",
      },
    })
      .then((response) => {
        if (!response.ok) throw Error(response.status);
        return raw ? response.text() : response.json();
      })
      .then((data) => active && set({ path, data }))
      .catch(() => active && set({ path, error: true }))
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [path, raw]);
  return state.path === path ? state : {};
}
export function parseRepo(r) {
  return (
    catalog.find((a) => a.repo.toLowerCase() === r.full_name.toLowerCase()) ?? {
      id: r.full_name,
      repo: r.full_name,
      name: r.name,
      description: r.description,
      stars: r.stargazers_count,
      avatar: r.owner.avatar_url,
      remote: true,
      platforms: "",
      forks: r.forks_count,
      issues: r.open_issues_count,
      language: r.language,
      license: r.license?.spdx_id,
    }
  );
}
export function Logo({ app }) {
  const [failed, setFailed] = useState(false);
  if (failed || (app.remote && !app.avatar))
    return <span className="logo monogram">{app.name[0]?.toUpperCase()}</span>;
  return (
    <span className="logo">
      {
        <img
          loading="lazy"
          alt=""
          onError={() => setFailed(true)}
          src={app.remote ? app.avatar : "/icons/" + app.id + ".png"}
        />
      }
    </span>
  );
}
export function PlatformSelect({ value, onChange }) {
  const [name, Icon] = platforms[value] || platforms[""];
  return (
    <label className="select">
      <Icon />
      <span>{name}</span>
      <ChevronDown />
      <select
        aria-label="Platform"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(platforms).map(([key, [label]]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Dialog({ children }) {
  const { show } = useStore();
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={() => show(null)}
      onClick={(e) => {
        if (e.target === ref.current) show(null);
      }}
    >
      <article>
        <button className="close" aria-label="Close" onClick={() => show(null)}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  );
}
export function Tabs({ options, value, onChange }) {
  return (
    <div className="tabs">
      {options.map((label) => (
        <button
          key={label}
          aria-pressed={label === value}
          onClick={() => onChange(label)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
