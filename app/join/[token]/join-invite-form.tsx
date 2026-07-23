"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import styles from "../../experiences/experience.module.css";

interface JoinEnvelope {
  data?: { path: string };
  error?: { message?: string };
}

export function JoinInviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/invites/${encodeURIComponent(token)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: form.get("displayName") }),
    });
    const body = (await response.json()) as JoinEnvelope;
    if (!response.ok || !body.data) {
      setError(body.error?.message ?? "Unable to join this room.");
      setBusy(false);
      return;
    }
    router.push(body.data.path);
    router.refresh();
  }

  return (
    <form className={styles.form} onSubmit={join}>
      <div className={styles.field}>
        <label htmlFor="guest-name">Display name</label>
        <input
          id="guest-name"
          name="displayName"
          autoComplete="nickname"
          placeholder="Uncle Mike"
          required
          minLength={2}
          maxLength={40}
        />
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.button} type="submit" disabled={busy}>
        {busy ? "Joining room…" : "Join the room"}
      </button>
    </form>
  );
}
