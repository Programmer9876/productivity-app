import { useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "@/firebase";
import { authErrorCode, authErrorMessage, MIN_PASSWORD_LENGTH } from "@/utils/authErrors";

interface Status {
  kind: "error" | "info";
  message: string;
}

/** Firebase only accepts return links to domains on the project's allow list. */
async function sendReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email, { url: window.location.origin });
  } catch (error) {
    if (!authErrorCode(error).endsWith("-continue-uri")) throw error;
    await sendPasswordResetEmail(auth, email);
  }
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setStatus(null);
    try {
      await action();
      if (success) setStatus({ kind: "info", message: success });
    } catch (error) {
      setStatus({ kind: "error", message: authErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const fail = (message: string) => setStatus({ kind: "error", message });
  const address = email.trim();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!address) return fail("Enter your email.");
    if (!password) return fail("Enter your password.");
    if (isSignUp && password.length < MIN_PASSWORD_LENGTH) {
      return fail(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
    }
    const submit = isSignUp ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    void run(() => submit(auth, address, password));
  };

  const handleReset = () => {
    if (!address) return fail("Enter your email first, then choose Forgot password.");
    void run(
      () => sendReset(address),
      `If ${address} has an account, a reset link is on its way. Check spam too.`,
    );
  };

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold">Commitlite</h1>
      <p className="mt-1 text-muted">
        Plan the day, focus, and see how long things really take.
      </p>

      <form onSubmit={handleSubmit} noValidate className="card mt-8 space-y-4">
        <h2 className="text-lg font-semibold">{isSignUp ? "Create account" : "Sign in"}</h2>
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            autoComplete="email"
            className="mt-1 w-full font-normal"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            className="mt-1 w-full font-normal"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {status && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            className={`text-sm ${status.kind === "error" ? "text-cheat-ink" : "text-muted"}`}
          >
            {status.message}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {isSignUp ? "Create account" : "Sign in"}
        </button>
        {!isSignUp && (
          <button
            type="button"
            onClick={handleReset}
            disabled={busy}
            className="w-full py-2 text-sm text-muted underline"
          >
            Forgot password?
          </button>
        )}
      </form>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setIsSignUp(!isSignUp);
          setStatus(null);
        }}
        className="mt-4 w-full py-2 text-sm font-medium text-accent"
      >
        {isSignUp ? "Have an account? Sign in" : "New here? Create an account"}
      </button>
    </main>
  );
}
