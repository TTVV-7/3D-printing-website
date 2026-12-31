import { Header } from "../components/Header.jsx";
import { Footer } from "../components/Footer.jsx";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { PriceChat } from "../components/PriceChat.jsx";
import { QuoteTop } from "../components/QuoteTop.jsx";
import { CustomWork } from "../components/CustomWork.jsx";
import { menu } from "../menu.js";
import { Costs, Details } from "../components/About.jsx";

// The Custom page, /custom/: send a file, see past jobs, what it costs and
// what it's made of. The shop (/models/) is its other half.
const asked = menu.find((g) => g.href === "/custom/").links;

export function CustomPage() {
  return (
    <>
      <QuoteTop title="Custom 3D printing" />
      <CustomWork home={false} />
      <section className="bg-paper pb-14 sm:pb-20">
        <div className="container-page">
          <h2 className="text-2xl font-bold sm:text-3xl">What people ask for</h2>
          <ul className="mt-5 grid gap-x-8 border-t border-ink/15 sm:grid-cols-2 lg:grid-cols-3">
            {asked.map((p) => (
              <li key={p.href} className="border-b border-ink/15">
                <a href={p.href} className="block py-3 font-medium hover:underline hover:decoration-flame hover:underline-offset-4">{p.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>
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
