import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy · Lesschat" };

/**
 * Public privacy policy. Meta asks for a Privacy Policy URL before an app can
 * be switched to Live, and on Unified login comment webhooks only arrive once
 * the app is Live.
 */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-sm leading-relaxed">
      <h1 className="text-xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-4 text-muted">
        Lesschat is a private tool that one Instagram account uses to reply to
        comments on its own posts and send the commenter a direct message. It is
        not offered to the public.
      </p>

      <h2 className="mt-8 font-semibold">What it stores</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          The connected Instagram account&apos;s id, username, profile picture
          and an encrypted access token.
        </li>
        <li>
          Comments on that account&apos;s posts that match one of its keywords:
          the comment id and text, and the commenter&apos;s Instagram id and
          username.
        </li>
        <li>
          Direct messages in that account&apos;s inbox, so the owner can read the
          conversation history.
        </li>
      </ul>

      <h2 className="mt-8 font-semibold">How it is used</h2>
      <p className="mt-2">
        Only to post the reply, send the message and show the account owner a log
        of what happened. Nothing is sold, shared with third parties or used for
        advertising.
      </p>

      <h2 className="mt-8 font-semibold">Deleting your data</h2>
      <p className="mt-2">
        See the{" "}
        <a className="underline" href="/data-deletion">
          data deletion instructions
        </a>
        .
      </p>
    </main>
  );
}
