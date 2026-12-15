import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { GridfinityPage } from "./GridfinityPage.jsx";

// The /gridfinity page: baseplates, drawer spacers and bins at set prices,
// a drawer-kit calculator and custom bins. Rendered in the browser by
// main.jsx and at build time by scripts/prerender.js.
export function Page() {
  return (
    <>
      <Header home="/" />
      <main>
        <GridfinityPage />
      </main>
      <Footer home="/" />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
