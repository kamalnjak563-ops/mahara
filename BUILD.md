# How this repo builds

The site is served from the repo root by GitHub Pages: `index.html`, `app.js`,
`style.css`, `config.js`. Only `app.js` and `style.css` are generated.

## Frontend

```sh
npm ci
npm run build        # esbuild src/main.tsx -> app.js, and copies src/style.css -> style.css
```

The build is `esbuild` with `bundle`, `minify`, `format=iife`, `legalComments=inline`.
`src/` is the only source of the frontend; never hand-edit `app.js`.

`index.html` and `config.js` are hand-maintained at the root. `config.js` holds the
runtime Supabase URL and publishable key and needs no rebuild.

## Aggregator function

`supabase/functions/job-aggregator/index.ts` is the source of the `job-aggregator`
Edge Function. Deploy it with:

```sh
supabase functions deploy job-aggregator --project-ref nwhlxlbcsupynpishlbx
```

or paste the file into the function editor in the Supabase dashboard and deploy.
The function is the only place that classifies job fields: `classifyField` assigns a
field only on real evidence (the title names it and does not point two ways, or the
description repeats it at least three times and at least double the runner-up) and
returns null otherwise. The AI is not allowed to set the field.

**The served `app.js` from the next deploy onward must be built by `npm run build` from `src/`, never hand-patched.** The file served today (md5 91f2bce6...) is the last hand-built bundle; a rebuild from this source produces the same size and the same code but not the same bytes (md5 a2c18be...), so from the next deploy the served file and a rebuild match exactly.
