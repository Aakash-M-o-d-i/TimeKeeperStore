import React, { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  LockKeyhole,
  Eye,
  EyeOff,
  UserRound,
  Mail,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { native, useStore, systems } from "./store";
import { Grid } from "./discover";
import "./landing.css";

export async function accountRequest(action, body) {
  const response = await fetch("/api/auth/" + action, {
    signal: AbortSignal.timeout(body ? 20000 : 5000),
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: body
      ? { "Content-Type": "application/json", "X-Time-Keeper": "web" }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please try again later.");
  return data;
}

export function AccountPanel() {
  const { user, go, updateUser } = useStore();
  const [error, setError] = useState("");
  if (native) return null;
  async function logout() {
    try {
      await accountRequest("logout", {});
      go("Home");
      updateUser(null);
    } catch {
      setError("Unable to log out. Check your connection and try again.");
    }
  }
  return (
    <section className="panel account">
      <h2>{user ? user.name : "Your account"}</h2>
      <p>
        {user
          ? user.email
          : "Log in or register to keep your library separate on this device."}
      </p>
      <div className="actions">
        {user ? (
          <>
            <button className="primary" onClick={() => go("Submissions")}>
              My submissions
            </button>
            {user.isAdmin && (
              <button onClick={() => go("Admin")}>Admin panel</button>
            )}
            <button onClick={logout}>
              <LogOut /> Log out
            </button>
          </>
        ) : (
          <>
            <button className="primary" onClick={() => go("Login")}>
              Log in
            </button>
            <button onClick={() => go("Register")}>Register</button>
          </>
        )}
      </div>
      {user && (
        <small className="accountId">
          Account ID <code>{user.id}</code>
        </small>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

let googleScript;
function loadGoogle() {
  if (!googleScript)
    googleScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client?hl=en";
      script.async = true;
      script.onload = () => resolve(window.google.accounts.id);
      script.onerror = () => {
        googleScript = null;
        script.remove();
        reject();
      };
      document.head.appendChild(script);
    });
  return googleScript;
}
function GoogleLogin({ submit }) {
  const { clientId } = useStore();
  const ref = useRef();
  const latest = useRef(submit);
  latest.current = submit;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogle()
      .then((id) => {
        if (!active) return;
        id.initialize({
          client_id: clientId,
          callback: ({ credential }) =>
            latest.current("google", { credential }),
          auto_select: false,
        });
        id.renderButton(ref.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: Math.min(380, ref.current.clientWidth),
          locale: "en",
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [clientId]);
  if (!clientId || failed)
    return (
      <div className="googleUnavailable">
        <FcGoogle />{" "}
        {failed
          ? "Google sign-in could not load."
          : "Google sign-in is not configured yet."}
      </div>
    );
  return <div className="googleLogin" ref={ref} />;
}

function AccountForm({ register }) {
  const { go, updateUser, offline } = useStore();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [visible, reveal] = useState(false);
  async function submit(action, values) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { user } = await accountRequest(action, values);
      go(
        location.hash === "#Admin"
          ? "Admin"
          : location.hash === "#Submissions"
            ? "Submissions"
            : "Profile",
      );
      updateUser(user);
    } catch (e) {
      setError(
        e instanceof TypeError || e instanceof SyntaxError
          ? "Cannot reach the account service. Check your connection."
          : e.message,
      );
      setPending(false);
    }
  }
  const title = register ? "Create account" : "Log in";
  return (
    <div className="authStage">
      <div className="authArt" aria-hidden="true" />
      <div className="authPane">
        <form
          className="panel authForm"
          onSubmit={(e) => {
            e.preventDefault();
            submit(
              register ? "register" : "login",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Keep a personal app library on this device."
              : "Log in to Time Keeper Store."}
          </p>
          {register && (
            <label>
              Name
              <span>
                <UserRound />
                <input
                  required
                  autoComplete="name"
                  name="name"
                  maxLength={80}
                  placeholder="Your name"
                />
              </span>
            </label>
          )}
          <label>
            Email address
            <span>
              <Mail />
              <input
                required
                autoComplete="email"
                type="email"
                name="email"
                maxLength={254}
                placeholder="you@example.com"
              />
            </span>
          </label>
          <label>
            Password
            <span>
              <LockKeyhole />
              <input
                required
                autoComplete={register ? "new-password" : "current-password"}
                name="password"
                minLength={10}
                maxLength={256}
                type={visible ? "text" : "password"}
                placeholder={
                  register ? "At least 10 characters" : "Your password"
                }
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
          {(error || offline) && (
            <p className="error" role="alert">
              {error ||
                "Account service unavailable. You can still explore the store."}
            </p>
          )}
          <button className="primary" disabled={pending}>
            {pending ? "Please wait…" : title}
            <ArrowRight />
          </button>
          <div className="or">or</div>
          <GoogleLogin submit={submit} />
          <div className="switch">
            {register ? "Already registered?" : "New to Time Keeper?"}{" "}
            <button
              type="button"
              onClick={() => go(register ? "Login" : "Register")}
            >
              {register ? "Log in" : "Register"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Welcome({ page }) {
  const { go, user, hidden, apps: catalog } = useStore();
  const [menu, setMenu] = useState(false);
  const home = page === "Home" || user;
  function visit(to) {
    setMenu(false);
    go(to);
  }
  return (
    <div className="welcome">
      <div className="landingBar">
        <button className="wordmark" onClick={() => visit("Home")}>
          <img src="/icon-192.png" alt="" />
          <span>
            Time Keeper <em>Store</em>
          </span>
        </button>
        <div className={"landingLinks " + (menu ? "expanded" : "")}>
          {["Explore", "Top Charts", "Library"].map((name) => (
            <button key={name} onClick={() => visit(name)}>
              {name}
            </button>
          ))}
        </div>
        <div className="access">
          {user ? (
            <button className="primary" onClick={() => visit("Profile")}>
              <UserRound /> My profile
            </button>
          ) : (
            <>
              <button className="login" onClick={() => visit("Login")}>
                Log in
              </button>
              <button className="primary" onClick={() => visit("Register")}>
                Register <ArrowUpRight />
              </button>
            </>
          )}
          <button
            className="menuToggle"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {home ? (
        <>
          <section className="poster">
            <div
              className="heroImage"
              role="img"
              aria-label="A developer overlooking the city and its clock tower"
            />
            <div className="posterCopy">
              <div className="eyebrow">
                <FaGithub /> GitHub app store
              </div>
              <h1>
                Discover apps
                <br />
                <em>from GitHub.</em>
              </h1>
              <p>
                Explore projects, compare releases, and download apps directly
                from their developers.
              </p>
              <button className="primary" onClick={() => visit("Explore")}>
                Explore apps <ArrowRight />
              </button>
              <div className="supported">
                {Object.values(systems).map(([name, Icon]) => (
                  <span key={name}>
                    <Icon /> {name}
                  </span>
                ))}
              </div>
            </div>
          </section>
          <section className="picks">
            <div className="sectionTitle">
              <h2>Featured apps</h2>
              <div className="rule" />
              <button onClick={() => visit("Explore")}>
                View all <ArrowRight />
              </button>
            </div>
            <Grid
              apps={catalog
                .filter((app) => !hidden.includes(app.id))
                .slice(0, 6)}
            />
          </section>
          <footer>
            <button onClick={() => visit("Home")}>Time Keeper Store</button>
            <a href="https://github.com/Aakash-M-o-d-i/TimeKeeperStore">
              <FaGithub /> Source code
            </a>
          </footer>
        </>
      ) : (
        <AccountForm key={page} register={page === "Register"} />
      )}
    </div>
  );
}
