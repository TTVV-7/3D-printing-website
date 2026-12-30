import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { MagnetsPage } from "./MagnetsPage.jsx";

// The /magnets page: World Drive's vehicles, places and planets as fridge
// magnets, picked into one request. Rendered in the browser by
// main.jsx and at build time by scripts/prerender.js.
export function Page() {
  return (
    <>
      <Header home="/" />
      <main>
        <MagnetsPage />
      </main>
      <Footer home="/" />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
