import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "../styles/login.scss";
import { requestPasswordReset, resetPassword, verifyEmail } from "../services/auth.api";

const Shell = ({ title, eyebrow, children }) => (
  <div className="auth-page recovery-page">
    <main className="recovery-card" aria-labelledby="recovery-title">
      <Link to="/login" className="recovery-brand">
        <span className="login-brand__ring" aria-hidden="true" />
        MoodMusic
      </Link>
      <p className="eyebrow">{eyebrow}</p>
      <h1 id="recovery-title">{title}</h1>
      {children}
    </main>
  </div>
);

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err?.response?.data?.message || "The request could not be sent. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Find your way back." eyebrow="Account recovery">
      {sent ? (
        <>
          <p className="recovery-note">
            If that email belongs to an account, a reset link is on its way. The link is valid for
            30 minutes.
          </p>
          <Link to="/login" className="button recovery-button">Back to sign in</Link>
        </>
      ) : (
        <form className="recovery-form" onSubmit={submit}>
          <p className="recovery-note">
            Enter the email on your account. We will send a link to choose a new password.
          </p>
          <label className="recovery-label" htmlFor="recovery-email">Email</label>
          <input
            id="recovery-email"
            className="recovery-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={busy}
          />
          {error && <p className="recovery-error" role="alert">{error}</p>}
          <button type="submit" className="button recovery-button" disabled={busy || !email.trim()}>
            {busy ? "Sending…" : "Send reset link"}
          </button>
          <Link to="/login" className="recovery-link">Back to sign in</Link>
        </form>
      )}
    </Shell>
  );
};

export const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err?.response?.data?.message || "The reset link is invalid or has expired.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title={done ? "The room is yours again." : "Choose a new password."} eyebrow="Reset password">
      {!token ? (
        <p className="recovery-note">This link is missing its token. Request a new reset email.</p>
      ) : done ? (
        <Link to="/login" className="button recovery-button">Sign in</Link>
      ) : (
        <form className="recovery-form" onSubmit={submit}>
          <label className="recovery-label" htmlFor="new-password">New password</label>
          <input
            id="new-password"
            className="recovery-input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={busy}
          />
          <label className="recovery-label" htmlFor="confirm-password">Confirm password</label>
          <input
            id="confirm-password"
            className="recovery-input"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
            disabled={busy}
          />
          {error && <p className="recovery-error" role="alert">{error}</p>}
          <button type="submit" className="button recovery-button" disabled={busy}>
            {busy ? "Saving…" : "Set new password"}
          </button>
        </form>
      )}
    </Shell>
  );
};

export const VerifyEmail = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [status, setStatus] = useState(token ? "checking" : "missing");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmail(token)
      .then(() => {
        if (active) setStatus("verified");
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err?.response?.data?.message || "This verification link is invalid or expired.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Shell
      title={status === "verified" ? "Email verified." : "Verifying your email."}
      eyebrow="Email verification"
    >
      {status === "checking" && <p className="recovery-note">Hold on while the desk checks the link.</p>}
      {status === "missing" && <p className="recovery-note">This link is missing its token.</p>}
      {status === "error" && <p className="recovery-error" role="alert">{message}</p>}
      {status === "verified" && (
        <p className="recovery-note">The address on your account is confirmed. You can sign in.</p>
      )}
      <Link to="/login" className="button recovery-button">Back to sign in</Link>
    </Shell>
  );
};
