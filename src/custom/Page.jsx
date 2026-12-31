import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { QuoteTop } from "../components/QuoteTop.jsx";
import { CustomWork } from "../components/CustomWork.jsx";
import { Costs, Details } from "../components/About.jsx";

// The Custom page, /custom/: send a file, see past jobs, what it costs and
// what it's made of. The shop (/models/) is its other half.
export function CustomPage() {
  return (
    <>
      <QuoteTop title="Custom 3D printing" />
      <CustomWork home={false} />
      <div className="bg-paper-dark"><Costs /></div>
      <Details />
    </>
  );
}

export function Page() {
  return (
    <>
      <Header home="/" news={false} />
      <main>
        <CustomPage />
      </main>
      <Footer />
      <CookieBanner />
      <ConsentAnalytics />
      <PriceChat />
    </>
  );
}
