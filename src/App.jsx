import { useEffect } from "react";
import { Header } from "./components/Header.jsx";
import { QuoteTop } from "./components/QuoteTop.jsx";
import { CustomWork } from "./components/CustomWork.jsx";
import { ShopShelves } from "./components/ShopShelves.jsx";
import { About, Details } from "./components/About.jsx";
import { Footer } from "./components/Footer.jsx";
import { CookieBanner } from "./components/CookieBanner.jsx";
import { ConsentAnalytics } from "./components/ConsentAnalytics.jsx";
import { PriceChat } from "./components/PriceChat.jsx";

export function App() {
  // What it costs moved to the Custom page.
  useEffect(() => {
    if (location.hash === "#services" || location.hash === "#pricing") location.replace("/custom/#services");
  }, []);
  return (
    <>
      <Header />
      <main>
        <QuoteTop title="What do you need made?" />
        <CustomWork />
        <ShopShelves />
        <About />
        <Details />
      </main>
      <Footer />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
