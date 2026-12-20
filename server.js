// CVPronto – tiny fixed-egress proxy for the Careerjet Job Search API (Render free, Frankfurt).
// Careerjet requires declared server IPs; Cloudflare Workers have none, Render regions do.
// Only forwards GET /cj to search.api.careerjet.net/v4/query. Auth: header x-proxy-key.
const http = require("http");
const https = require("https");
const KEY = process.env.PROXY_KEY || "", CJ = process.env.CAREERJET_KEY || "", REF = process.env.REFERER || "https://cvpronto.workseal2026.workers.dev/";
const ALLOWED = ["locale_code","keywords","location","contract_type","work_hours","fragment_size","sort","offset","page","page_size","radius","user_ip","user_agent"];
function send(res, code, obj) { res.writeHead(code, {"content-type":"application/json"}); res.end(typeof obj === "string" ? obj : JSON.stringify(obj)); }
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/health") return send(res, 200, {ok:true});
  if (u.pathname === "/ip") { if (req.headers["x-proxy-key"] !== KEY || !KEY) return send(res, 401, {error:"unauthorized"});
    return https.get("https://api.ipify.org?format=json", r => { let b=""; r.on("data", d => b += d); r.on("end", () => send(res, 200, b)); }).on("error", e => send(res, 502, {error:String(e)})); }
  if (u.pathname !== "/cj") return send(res, 404, {error:"nf"});
  if (!KEY || req.headers["x-proxy-key"] !== KEY) return send(res, 401, {error:"unauthorized"});
  const q = new URLSearchParams();
  for (const k of ALLOWED) if (u.searchParams.has(k)) q.set(k, u.searchParams.get(k).slice(0, 400));
  const opt = { hostname: "search.api.careerjet.net", path: "/v4/query?" + q.toString(), method: "GET", timeout: 15000,
    headers: { "Authorization": "Basic " + Buffer.from(CJ + ":").toString("base64"), "Referer": REF, "Accept": "application/json" } };
  const r2 = https.request(opt, r => { let b = ""; r.on("data", d => b += d); r.on("end", () => { res.writeHead(r.statusCode, {"content-type":"application/json"}); res.end(b); }); });
  r2.on("timeout", () => r2.destroy(new Error("timeout"))); r2.on("error", e => send(res, 502, {error:"upstream", detail:String(e.message)})); r2.end();
}).listen(process.env.PORT || 10000);
