import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { createElement, type ReactNode } from "react";
import "../src/index.css";
import VoiceIsland from "../src/voice/VoiceIsland";
import { readAddress } from "../src/data/regions";
import { VoiceProvider } from "../src/voice/VoiceProvider";
import "../src/phone.css";

const GA_MEASUREMENT_ID = "G-J0GMS15LJ0";

export function Layout({ children }: { children: ReactNode }) {
  const { region } = readAddress(useLocation().pathname);

  return (
    <html lang={region.lang}>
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
        
        {/* Analytics runs only on the real domain, so previews and test deployments do not pollute the reports. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if(/(^|\\.)eurodigi\\.ai$/.test(location.hostname)){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}';document.head.appendChild(s);window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');}`,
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
  // The voice assistant lives here, above every page, so a conversation continues while pages change.
  return (
    <VoiceProvider>
      <Outlet />
      <VoiceIsland />
    </VoiceProvider>
  );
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
