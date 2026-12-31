import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { AreaPage } from "./AreaPage.jsx";

// /3d-printing/<area>/: rendered in the browser by main.jsx and at build time
// by scripts/prerender.js, once per area.
export function Page({ area }) {
  return (
    <>
      <Header home="/" />
      <main>
        <AreaPage area={area} />
      </main>
      <Footer home="/" />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
