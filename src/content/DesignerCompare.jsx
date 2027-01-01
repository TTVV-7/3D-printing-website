import { Check, Minus } from "lucide-react";

// How the editor compares with Shapr3D, for people searching for a free
// alternative. Keep it honest: Shapr3D is a full professional CAD app, and
// the rows where it does more say so. Only rows we can stand behind:
// [ours, theirs]: true, false or text.
const COMPARE = [
  ["Price", "Free", "Subscription for the full app"],
  ["Account needed", "No", "Yes"],
  ["Runs in", "Any browser, phone included", "An installed app"],
  ["Sketch, extrude, holes and pockets", true, true],
  ["Parametric history: edit any step and the part rebuilds", true, true],
  ["Sketch constraints and driving dimensions", true, true],
  ["Fillets and chamfers", "Straight edges and round rims", true],
  ["Lofts and sweeps", false, true],
  ["Import STL, 3MF and STEP files", true, true],
  ["STEP export for engineering work", false, true],
  ["Printed and delivered for you", "Fixed-price quote, printed in Vancouver", false],
];

function Cell({ value }) {
  if (value === true) return <Check size={18} className="text-flame" aria-label="Yes" />;
  if (value === false) return <Minus size={18} className="text-ink/30" aria-label="No" />;
  return <span>{value}</span>;
}

export function DesignerCompare() {
  return (
    <div className="mb-10">
      <h2 className="text-2xl font-bold sm:text-3xl">Compared with Shapr3D</h2>
      <a href="/design/" className="mt-5 block overflow-hidden rounded-2xl border border-ink/10">
        <img
          src="/designer/editor-1104.webp"
          width="1104"
          height="690"
          loading="lazy"
          alt="The designer open on a name keyring in a script typeface, a pet tag, a screw-top jar and lid, and a bolt and nut, with its list of typefaces open."
          className="block h-auto w-full"
        />
      </a>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
        <table className="w-full text-left text-sm sm:min-w-[32rem]">
          <thead>
            <tr>
              <th className="px-3 py-3 sm:px-4" scope="col"><span className="sr-only">Feature</span></th>
              <th className="px-2 py-3 sm:px-3 font-semibold" scope="col">Print Yours designer</th>
              <th className="px-2 py-3 sm:px-3 font-semibold" scope="col">Shapr3D</th>
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([label, ours, theirs]) => (
              <tr key={label} className="border-t border-ink/10 align-top">
                <th scope="row" className="px-3 py-3 sm:px-4 font-medium">{label}</th>
                <td className="px-2 py-3 sm:px-3 text-ink/75"><Cell value={ours} /></td>
                <td className="px-2 py-3 sm:px-3 text-ink/75"><Cell value={theirs} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink/60">
        Shapr3D is a trademark of Shapr3D Zrt., which isn't connected with Print Yours. Compared with its published
        features as of December 2026; for precise engineering CAD, it's the better tool.
      </p>
    </div>
  );
}
