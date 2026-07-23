import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/cw/server";
import { AuthForm } from "./auth-form";
import styles from "../experiences/experience.module.css";

function safeNext(value: string | string[] | undefined) {
  const next = typeof value === "string" ? value : "/experiences";
  return next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/experiences";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentHost()) redirect(next);

  return (
    <main className={styles.shell}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}><b>CW</b><span>LIVE</span></Link>
      </nav>
      <div className={styles.authWrap}>
        <section className={styles.authCard}>
          <p className={styles.eyebrow}>HOST ACCESS</p>
          <h1>Bring your people into the game.</h1>
          <p>Create a host account or return to the rooms you already run.</p>
          <AuthForm nextPath={next} />
        </section>
      </div>
    </main>
  );
}
