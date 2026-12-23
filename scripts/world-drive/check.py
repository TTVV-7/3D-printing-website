"""python3 check.py <World Drive checkout> <captures> <checks.json>: builds every piece's solids and checks they'll print."""
import json, multiprocessing as mp, sys
import print_files as f, worlds


def one(id):
    try:
        p = f.load(id, CAP); S = f.solids(p); u = S[0][1]
        for _, s in S[1:]: u = u + s
        big = sorted((s.volume() for s in u.decompose()), reverse=True); b = u.bounding_box()
        return dict(id=id, colours=[n for n, _ in S], size=[round(b[3]), round(b[4])], high=round(b[5], 1), grams=round(u.volume() * 1.24 / 1000, 1), room=round(p["room"], 1),
                    bad=[n for n, s in S if s.status().name != "NoError"], overlap=round(sum(s.volume() for _, s in S) - u.volume(), 2), loose=round(sum(big[1:]), 2))
    except Exception as e: return dict(id=id, error=repr(e))


if __name__ == "__main__":
    repo, CAP, out = sys.argv[1:]; worlds.start(repo); mp.set_start_method("fork")
    ids = [i["id"] for i in json.loads((f.HERE / "items.json").read_text())] + worlds.IDS
    with mp.Pool(4) as p: R = p.map(one, ids, chunksize=2)
    json.dump(R, open(out, "w"))
    # A magnet needs 5.15 mm of pocket and a wall round it.
    for r in R:
        if r.get("error") or r["bad"] or r["overlap"] > 1 or r["loose"] > .5 or (r["room"] < 6.3 and "coaster" not in r["id"]): print(r)
    g = sorted(r["grams"] for r in R if "error" not in r and "coaster" not in r["id"]); print(len(R), "pieces; magnets", g[0], "to", g[-1], "g, half under", g[len(g) // 2])
