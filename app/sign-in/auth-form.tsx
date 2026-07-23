"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import styles from "../experiences/experience.module.css";

interface ErrorEnvelope {
  error?: { message?: string };
}

export function AuthForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "sign-in">("register");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch(
      mode === "register" ? "/api/auth/register" : "/api/auth/sign-in",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
        }),
      },
    );
    const body = (await response.json()) as ErrorEnvelope;
    if (!response.ok) {
      setError(body.error?.message ?? "Unable to continue.");
      setIsSubmitting(false);
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  return (
    <>
      <div className={styles.tabs}>
        <button
          type="button"
          className={mode === "register" ? styles.activeTab : ""}
          onClick={() => { setMode("register"); setError(null); }}
        >
          Create account
        </button>
        <button
          type="button"
          className={mode === "sign-in" ? styles.activeTab : ""}
          onClick={() => { setMode("sign-in"); setError(null); }}
        >
          Sign in
        </button>
      </div>
      <form className={styles.form} onSubmit={submit}>
        {mode === "register" && (
          <div className={styles.field}>
            <label htmlFor="host-name">Your name</label>
            <input id="host-name" name="name" autoComplete="name" required minLength={2} maxLength={60} />
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor="host-email">Email</label>
          <input id="host-email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className={styles.field}>
          <label htmlFor="host-password">Password</label>
          <input
            id="host-password"
            name="password"
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            minLength={8}
            maxLength={128}
          />
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.button} type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Opening your room…" : mode === "register" ? "Create host account" : "Sign in"}
        </button>
      </form>
    </>
  );
}
