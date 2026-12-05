"""Build the single-file Deno bundle the Supabase function editor accepts.

db.mjs is inlined ahead of index.ts (its `export` keywords are stripped) and the
dynamic import in the Deno bootstrap is removed, because the dashboard editor
deploys one file and a runtime import('./db.mjs') fails there.
"""
import json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
fn = root / 'supabase' / 'functions' / 'job-aggregator'
db = (fn / 'db.mjs').read_text()
idx = (fn / 'index.ts').read_text()

db = re.sub(r'^export ', '', db, flags=re.M)
idx = idx.replace("  const { createSupabaseDb } = await import('./db.mjs');\n", "")

bundle = db.rstrip() + "\n\n" + idx
out = root / '.tmp' / 'deploy_index.ts'
out.write_text(bundle)

js = "const src=" + json.dumps(bundle) + ";const m=window.monaco.editor.getModels();m[m.length-1].setValue(src);return 'len='+src.length;"
(root / '.tmp' / 'deploy_fn.js').write_text(js)
print('bundle bytes', len(bundle))
