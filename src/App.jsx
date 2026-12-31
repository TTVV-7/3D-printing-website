import { Header } from "./components/Header.jsx";
import { Start } from "./components/Start.jsx";
import { CustomWork } from "./components/CustomWork.jsx";
import { ShopShelves } from "./components/ShopShelves.jsx";
import { About, Details } from "./components/About.jsx";
import { Footer } from "./components/Footer.jsx";
import { CookieBanner } from "./components/CookieBanner.jsx";
import { ConsentAnalytics } from "./components/ConsentAnalytics.jsx";
import { PriceChat } from "./components/PriceChat.jsx";

export function App() {
  return (
    <>
      <Header />
      <main>
        <Start />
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
