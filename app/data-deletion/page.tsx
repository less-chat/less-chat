import type { Metadata } from "next";

export const metadata: Metadata = { title: "Data deletion · Lesschat" };

/** Public data deletion instructions, for Meta's Data Deletion Instructions URL. */
export default function DataDeletionPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-sm leading-relaxed">
      <h1 className="text-xl font-semibold tracking-tight">Data deletion</h1>

      <h2 className="mt-8 font-semibold">If you commented on a post</h2>
      <p className="mt-2">
        Send a direct message to the Instagram account whose post you commented
        on and ask for your data to be deleted. Your comment and messages are
        removed from Lesschat within 30 days.
      </p>

      <h2 className="mt-8 font-semibold">If you own the connected account</h2>
      <p className="mt-2">
        Remove the app in Instagram under{" "}
        <strong>Settings → Apps and websites</strong>, or in Facebook under{" "}
        <strong>Settings → Business integrations</strong>. This stops all access.
        Then delete the database to remove everything Lesschat stored.
      </p>

      <p className="mt-8">
        <a className="underline" href="/privacy">
          Privacy policy
        </a>
      </p>
    </main>
  );
}
