// Serve worker/worker.js on 127.0.0.1:8787 so plantdoc-eval.py measures the exact Worker code without a deploy.
// Run: GEMINI_API_KEY=... node test/vision/worker-local.mjs   (the key is only read from the environment, never printed)
import http from "node:http";
import worker from "../../worker/worker.js";

const env = { GEMINI_API_KEY: process.env.GEMINI_API_KEY, DAILY_CAP: "100000", PER_IP_HOURLY: "100000",
  CANDIDATE_SIGNS: process.env.CANDIDATE_SIGNS, GEMINI_MODELS: process.env.GEMINI_MODELS,
  REFS_MODE: process.env.REFS_MODE, REFS_BASE: process.env.REFS_BASE };
if (!env.GEMINI_API_KEY) { console.error("GEMINI_API_KEY is not set"); process.exit(1); }
const port = Number(process.env.PORT) || 8787;

http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);
  const r = await worker.fetch(new Request("http://127.0.0.1:" + port + req.url, { method: req.method, headers: req.headers, body }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log("worker on http://127.0.0.1:" + port));
