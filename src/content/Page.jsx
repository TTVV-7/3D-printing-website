import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { ContentPage } from "./ContentPage.jsx";

// Guides and project pages: rendered in the browser by main.jsx and at build
// time by scripts/prerender.js, once per path in pages.js.
export function Page({ path }) {
  return (
    <>
      <Header home="/" />
      <main>
        <ContentPage path={path} />
      </main>
      <Footer home="/" />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
