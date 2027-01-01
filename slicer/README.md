# The slicer behind the firm price

A customer drops an STL or 3MF into the quote form and sees the instant
estimate straight away. Meanwhile the file goes through a real slicer, and the
range turns into one firm price, usually within 10 to 30 seconds.

```
quote form -> /api/slice (cloudflare/slice.js) -> printyours-slicer Worker (worker/)
           -> container: server.py -> OrcaSlicer with the Snapmaker U1 profiles
```

`printyours-slicer` is a Worker of its own so that nothing here can stop the
site from deploying. If it's missing, asleep past its cap, or broken, the form
stays on the instant estimate, exactly as before.

## The price

Same rates as the estimate (`estimate` in `site.config.js`), but on the
slicer's grams (supports included) and hours: `src/lib/firmPrice.js`. The
Worker works it out again from the uploaded files before a request is saved or
emailed (`cloudflare/firm-price.js`), so a price can't be made up in the
browser. If it can't be confirmed, the request arrives starting with "CHECK
THE PRICE".

Every file is sliced in one colour. Black and white are free, and each other colour
adds its material's flat `perColour` to the order, once (`src/lib/colourPrice.js`). The colours are
the ones picked in the quote form or, for a 3MF saved in colours, the ones the slicer
reads from the file (`filaments`). That doesn't cover every slow swap: on six files in
December 2026, two colours really took $1.07 to $3.71 more, and four $1.46 to $4.13.

The form's "Fine detail" choice is sliced with a 0.2 mm nozzle (the `*-fine-nozzle.json`
profiles), in PLA or PETG. It takes 4 to 5.5 times as long as the 0.4, and is priced on that.

It stays an estimate, for a person to confirm, when:

- the quality is Adaptive (the slicer's command line can't do it)
- there's added text or images, a link, or a file that isn't an STL, 3MF or photo
- a file uses more than four colours, or says so in a way the slicer can't follow
- a part is bigger than the bed, has gaps, won't slice, or takes over two minutes
- the total is over `firm.maxTotal` ($200)
- the sliced price is under 0.4 or over 2.5 times the estimate

## What it can cost

Cloudflare bills a container for the time it's awake. `worker/usage.js` counts
that and stops slicing at **3,000 seconds a day and 20,000 a month** (plus 40
slices per visitor per day). There is only ever one container (1 vCPU, 4 GiB).

The US$5 Workers Paid plan includes 22,500 seconds at that size, so on its own
this stays inside the plan. If another project's containers had used up the
whole allowance, 20,000 seconds would add at most about US$0.61 a month
(December 2026 prices).

It stays awake 45 seconds after each file, for the next one, then shuts down.

## Turning it on and off

It's on while `services` is in the main `wrangler.jsonc`. Commenting that line
out and merging turns it off, and quotes keep the instant estimate.

The `printyours-slicer` Worker builds from `main` (path `slicer`, deploy command
`npx wrangler deploy`, build watch path `slicer/*`) and needs the Workers Paid
plan. Don't delete it while the line is in: the site couldn't deploy.

`COLOUR_PRICES` in the main `wrangler.jsonc` decides whether multi-colour files
get a firm price or stay an estimate.

## Working on it

- `cd slicer && npx wrangler dev` runs the Worker and the container (needs Docker).
- `docker build -t slicer . && docker run -p 8080:8080 slicer` runs just the slicer.
- `flatten-profiles.mjs` rebuilds `profiles/` from Snapmaker's own profiles.
- After changing the profiles, the slicer or its options, raise `VERSION` in
  `worker/index.js`, or remembered answers keep the old figures.
