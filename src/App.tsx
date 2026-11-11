import { useEffect, useState, type FormEvent } from "react";
import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { api, field, message } from "./api";
import Workspace from "./Workspace";
import PublicView from "./PublicView";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      Floor<span className="brand-caption">Tournament desk</span>
    </Link>
  );
}
function Login({ onLogin }: { onLogin: () => void }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/auth/login", {
        email: field(form, "email"),
        password: String(form.get("password") ?? ""),
      });
      onLogin();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-layout">
      <section className="login-intro">
        <Brand />
        <div>
          <p className="muted">British & Asian Parliamentary</p>
          <h1>
            A clear floor.
            <br />A fair competition.
          </h1>
          <p>
            Your tournament, from the first draw to the final decision. One desk
            for the organizer. One page for everyone else.
          </p>
        </div>
        <p className="muted">Set the field. Make the draw. Keep the record.</p>
      </section>
      <section className="login-panel">
        <form onSubmit={login}>
          <h2>Organizer sign in</h2>
          <p className="muted">Open your tournament workspace.</p>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p className="hint">
            Participants can open the shared tournament link without signing in.
          </p>
        </form>
      </section>
    </main>
  );
}
interface EventSummary {
  id: string;
  slug: string;
  name: string;
  format: string;
  status: string;
  teamCount: number;
  prelimCount: number;
  completedRounds: number;
  createdAt: string;
}
function Tournaments() {
  const [events, setEvents] = useState<EventSummary[]>([]),
    [create, setCreate] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    void api<{ tournaments: EventSummary[] }>("/tournaments")
      .then((data) => setEvents(data.tournaments))
      .catch((e) => setError(message(e)));
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await api<{ tournament: { id: string } }>("/tournaments", {
        name: field(form, "name"),
        format: field(form, "format"),
        prelimCount: Number(form.get("prelimCount")),
      });
      navigate(`/tournaments/${data.tournament.id}?tab=teams`);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page">
      <div className="page-title">
        <div>
          <p className="muted">The organizer's desk</p>
          <h1>Your tournaments</h1>
          <p className="muted">
            Start a competition or pick up where you left off.
          </p>
        </div>
        <button className="primary" onClick={() => setCreate(true)}>
          New tournament
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {events.length ? (
        <div className="event-list">
          {events.map((event) => (
            <Link
              className="event-row"
              to={`/tournaments/${event.id}`}
              key={event.id}
            >
              <span className="format-tile">{event.format}</span>
              <div>
                <h2>{event.name}</h2>
                <p>
                  {event.teamCount} teams <span aria-hidden="true">/</span>{" "}
                  {event.prelimCount} preliminary rounds
                </p>
              </div>
              <span className={`badge ${event.status}`}>
                {event.status === "setup"
                  ? "In preparation"
                  : event.status === "running"
                    ? "In progress"
                    : "Completed"}
              </span>
              <span className="event-date">
                {new Date(event.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              <span className="open-label">Open</span>
            </Link>
          ))}
        </div>
      ) : (
        <section className="empty">
          <span className="empty-draw" aria-hidden="true">
            <span>OG</span>
            <span>OO</span>
            <span>CG</span>
            <span>CO</span>
          </span>
          <h2>Your first tournament starts here</h2>
          <p>Create an event, add your teams, and prepare the first draw.</p>
          <button onClick={() => setCreate(true)}>
            Create your first tournament
          </button>
        </section>
      )}
      {create && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-title"
            className="modal compact"
          >
            <button
              className="close"
              aria-label="Close new tournament"
              onClick={() => setCreate(false)}
            >
              ×
            </button>
            <h2 id="create-title">New tournament</h2>
            <form onSubmit={submit}>
              <label>
                Tournament name
                <input name="name" required maxLength={160} autoFocus />
              </label>
              <label>
                Debating format
                <select name="format" defaultValue="BP">
                  <option value="BP">British Parliamentary</option>
                  <option value="AP">Asian Parliamentary</option>
                </select>
              </label>
              <label>
                Preliminary rounds
                <input
                  name="prelimCount"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue="3"
                  required
                />
              </label>
              <p className="hint">
                A top-four break follows the preliminary rounds. You can change
                the break size later.
              </p>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary" disabled={busy}>
                Create tournament
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
function Organizer() {
  const [loaded, setLoaded] = useState(false),
    [email, setEmail] = useState<string>();
  useEffect(() => {
    void api<{ organizer: { email: string } }>("/auth/session")
      .then((data) => setEmail(data.organizer.email))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  if (!loaded)
    return (
      <p className="loading" role="status">
        Opening the desk…
      </p>
    );
  if (!email)
    return (
      <Login
        onLogin={() => {
          void api<{ organizer: { email: string } }>("/auth/session").then(
            (data) => setEmail(data.organizer.email),
          );
        }}
      />
    );
  return (
    <>
      <header className="app-header">
        <Brand />
        <div className="account">
          <span>{email}</span>
          <button
            className="text-button"
            onClick={() => {
              void api("/auth/logout", {}).then(() => setEmail(undefined));
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Tournaments />} />
        <Route path="/tournaments/:id" element={<Workspace />} />
        <Route
          path="*"
          element={
            <main className="page">
              <h1>Page not found</h1>
              <Link to="/">Open your tournaments</Link>
            </main>
          }
        />
      </Routes>
    </>
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/t/:slug" element={<PublicView />} />
      <Route path="*" element={<Organizer />} />
    </Routes>
  );
}
