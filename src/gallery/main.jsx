import React from "react";
import ReactDOM from "react-dom/client";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { GalleryPage } from "./GalleryPage.jsx";
import "../index.css";

// /gallery/ and /gallery/<slug>: designs people made in the editor and chose
// to post. The Worker writes each page's title, picture and data into the
// HTML (cloudflare/gallery.js); this takes over from there.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Header home="/" />
    <main>
      <GalleryPage />
    </main>
    <Footer home="/" />
    <CookieBanner />
    <ConsentAnalytics />
    <SpeedInsights />
  </React.StrictMode>,
);
