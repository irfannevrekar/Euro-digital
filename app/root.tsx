import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { createElement, type ReactNode } from "react";
import "../src/index.css";
import "../src/phone.css";

const GA_MEASUREMENT_ID = "G-J0GMS15LJ0";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="google-site-verification" content="x0gjXxEa0yUk0u2hWhbNLM7O4LeucS-HNMlhkxP6xc0" />
        {/*
          Google tag (gtag.js). root.tsx renders the HTML for every route (index.html is not used by the
          React Router build). The initial page_view comes from gtag('config'); client-side route changes
          are recorded by GA4 enhanced measurement ("Page changes based on browser history events"), so
          no manual page_view is sent here, which avoids duplicates.
        */}
        
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');`,
          }}
        />
        <link rel="icon" type="image/svg+xml" href="/logo/logo.svg" />
        <link rel="preconnect" href="https://48yfcqwona.ucarecd.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://2c3wn7zfav.ucarecd.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://sidewidget.vercel.app/react-widget-uv.css" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        <script dangerouslySetInnerHTML={{ __html: "window.process = { env: {} };" }} />
        <script src="https://sidewidget.vercel.app/react-widget-uv.iife.js" />
        {createElement("react-widget-uv", {
          agent_id: "ebf9ffdb-d13a-493b-ac24-7fcd8fdcfb49",
          schema: "237bc2c6-ef87-4def-be84-701cd673df42",
          type: "thunderemotionlite",
        })}
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "The requested page could not be loaded.";

  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="mb-4 text-4xl font-bold">Page unavailable</h1>
      <p>{message}</p>
    </main>
  );
}
