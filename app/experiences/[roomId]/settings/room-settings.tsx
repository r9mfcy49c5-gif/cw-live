"use client";

import { FormEvent, useState } from "react";
import type { ExperienceRoom, RoomMember } from "@/lib/cw/types";
import styles from "../../experience.module.css";

interface ApiEnvelope<T> {
  data?: T;
  error?: { message?: string };
}

export function RoomSettings({
  room,
  initialMembers,
}: {
  room: ExperienceRoom;
  initialMembers: RoomMember[];
}) {
  const [members, setMembers] = useState(initialMembers);
  const [saved, setSaved] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [inviteExpiry, setInviteExpiry] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("save");
    setSaved(false);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("name"), access: form.get("access") }),
    });
    const body = (await response.json()) as ApiEnvelope<ExperienceRoom>;
    if (!response.ok) setError(body.error?.message ?? "Unable to save room settings.");
    else setSaved(true);
    setBusyAction(null);
  }

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("invite");
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/rooms/${room.id}/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expiresInHours: Number(form.get("expiresInHours")) }),
    });
    const body = (await response.json()) as ApiEnvelope<{ path: string; expiresAt: string }>;
    if (!response.ok || !body.data) {
      setError(body.error?.message ?? "Unable to create an invite.");
    } else {
      setInviteUrl(`${window.location.origin}${body.data.path}`);
      setInviteExpiry(body.data.expiresAt);
    }
    setBusyAction(null);
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setSaved(true);
  }

  async function removeMember(member: RoomMember) {
    setBusyAction(member.id);
    setError(null);
    const response = await fetch(`/api/rooms/${room.id}/members/${member.id}`, {
      method: "DELETE",
    });
    const body = (await response.json()) as ApiEnvelope<{ removed: boolean }>;
    if (!response.ok) setError(body.error?.message ?? "Unable to remove this guest.");
    else setMembers((current) => current.filter((item) => item.id !== member.id));
    setBusyAction(null);
  }

  return (
    <div className={styles.settingsGrid}>
      <section className={styles.settingsCard}>
        <small>ROOM DETAILS</small>
        <h2>Name and access</h2>
        <form className={styles.form} onSubmit={saveRoom}>
          <div className={styles.field}>
            <label htmlFor="settings-name">Room name</label>
            <input id="settings-name" name="name" defaultValue={room.name} required minLength={3} maxLength={80} />
          </div>
          <fieldset className={styles.fieldset}>
            <legend>Guest access</legend>
            <div className={styles.radioGrid}>
              <label>
                <input type="radio" name="access" value="invite" defaultChecked={room.access === "invite"} />
                <span>Invite only<small>Anyone with an active secure link can join.</small></span>
              </label>
              <label>
                <input type="radio" name="access" value="closed" defaultChecked={room.access === "closed"} />
                <span>Close guest access<small>Existing members stay; new joins are blocked.</small></span>
              </label>
            </div>
          </fieldset>
          {saved && <p className={styles.success}>Saved.</p>}
          <button className={styles.button} type="submit" disabled={busyAction === "save"}>
            {busyAction === "save" ? "Saving…" : "Save settings"}
          </button>
        </form>
      </section>

      <section className={styles.settingsCard}>
        <small>SECURE INVITES</small>
        <h2>Create a guest link</h2>
        <form className={styles.form} onSubmit={createInvite}>
          <div className={styles.field}>
            <label htmlFor="invite-expiry">Link expires after</label>
            <select id="invite-expiry" name="expiresInHours" defaultValue="72">
              <option value="1">1 hour</option>
              <option value="24">24 hours</option>
              <option value="72">3 days</option>
              <option value="168">7 days</option>
            </select>
          </div>
          <button className={styles.button} type="submit" disabled={busyAction === "invite"}>
            {busyAction === "invite" ? "Creating link…" : "Generate invite link"}
          </button>
        </form>
        {inviteUrl && (
          <div className={styles.inviteResult}>
            <div>
              <code>{inviteUrl}</code>
              <small>Expires {inviteExpiry?.slice(0, 16).replace("T", " ")} UTC</small>
            </div>
            <button className={styles.secondaryButton} type="button" onClick={copyInvite}>Copy</button>
          </div>
        )}
      </section>

      <section className={styles.settingsCard}>
        <small>MEMBERS</small>
        <h2>{members.length} {members.length === 1 ? "person" : "people"} in this room</h2>
        <div className={styles.memberList}>
          {members.map((member) => (
            <div className={styles.memberRow} key={member.id}>
              <p><b>{member.displayName}</b><small>{member.role === "host" ? "Host" : "Guest"}</small></p>
              {member.role === "guest" && (
                <button
                  className={styles.dangerButton}
                  type="button"
                  onClick={() => removeMember(member)}
                  disabled={busyAction === member.id}
                >
                  {busyAction === member.id ? "Removing…" : "Remove"}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className={styles.settingsCard}>
        <small>GAME</small>
        <h2>Selected MLB game</h2>
        <p>{room.gameId}</p>
        <small>The game is locked to this experience so everyone sees the same feed.</small>
      </section>

      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
