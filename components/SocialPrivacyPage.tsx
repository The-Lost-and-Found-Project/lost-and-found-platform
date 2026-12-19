import type { ReactNode } from "react";

export const privacyContact = "info@lostandfoundproject.org";

export function PrivacyContact() {
  return <a className="break-words underline underline-offset-4" href={`mailto:${privacyContact}`}>{privacyContact}</a>;
}

export function SocialPrivacyPage({ title, children, as: Container = "main" }: { title: string; children: ReactNode; as?: "main" | "article" }) {
  return (
    <Container className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <header className="mb-8">
        <p className="mb-2 text-sm font-semibold">The Lost and Found Project</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      </header>
      <div className="space-y-6 leading-relaxed [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold">
        {children}
      </div>
    </Container>
  );
}
