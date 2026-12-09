/**
 * coralctrl stats: anonymous play counts, time played, country and written feedback for coralctrl games.
 * No IP addresses, no cookies, no names. A random per-tab id is used only to count each visit once.
 * The dashboard lives at /dash?k=<key>; the key is a Worker variable, never in this file.
 */
const GAMES = ["driftlight", "wind"];
const ORIGINS = [/^https:\/\/driftlight\.coralctrl\.workers\.dev$/, /^https:\/\/wind-weaver\.coralctrl\.workers\.dev$/, /^http:\/\/127\.0\.0\.1:\d+$/, /^http:\/\/localhost:\d+$/];

const cors = (req) => {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ORIGINS.some((r) => r.test(o)) ? o : "https://driftlight.coralctrl.workers.dev", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", Vary: "Origin" };
};
const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);

async function bump(env, g, patch) {
  const key = `d:${day()}`;
  const cur = JSON.parse((await env.STATS.get(key)) || "{}");
  cur[g] = cur[g] || { sessions: 0, seconds: 0, countries: {}, ends: 0 };
  patch(cur[g]);
  await env.STATS.put(key, JSON.stringify(cur), { expirationTtl: 60 * 60 * 24 * 120 });
}

async function handleEvent(req, env) {
  const b = await req.json().catch(() => null);
  if (!b || !GAMES.includes(b.g)) return new Response("bad", { status: 400, headers: cors(req) });
  const sid = clean(b.s, 24).replace(/[^a-z0-9]/gi, "");
  if (!sid) return new Response("bad", { status: 400, headers: cors(req) });
  const country = clean(req.cf && req.cf.country, 2).toUpperCase() || "??";
  const sk = `s:${b.g}:${sid}`;
  const seen = await env.STATS.get(sk);
  if (b.t === "start") {
    if (seen) return new Response("ok", { headers: cors(req) });
    await env.STATS.put(sk, String(Date.now()), { expirationTtl: 60 * 60 * 6 });
    await bump(env, b.g, (d) => {
      d.sessions += 1;
      d.countries[country] = (d.countries[country] || 0) + 1;
    });
  } else if (b.t === "beat" && seen) {
    // Active seconds since the last beat, never more than 40, and never faster than the clock allows.
    const last = Number(seen) || 0;
    const allowed = Math.min(40, Math.max(0, (Date.now() - last) / 1000 + 2));
    const add = Math.max(0, Math.min(Number(b.sec) || 0, allowed));
    await env.STATS.put(sk, String(Date.now()), { expirationTtl: 60 * 60 * 6 });
    if (add > 0) await bump(env, b.g, (d) => (d.seconds += add));
  }
  return new Response("ok", { headers: cors(req) });
}

async function handleFeedback(req, env) {
  const b = await req.json().catch(() => null);
  if (!b || !GAMES.includes(b.g)) return new Response("bad", { status: 400, headers: cors(req) });
  const text = clean(b.text, 900);
  if (text.length < 3) return new Response("short", { status: 400, headers: cors(req) });
  const sid = clean(b.s, 24).replace(/[^a-z0-9]/gi, "") || "x";
  const rk = `r:${sid}`;
  const n = Number((await env.STATS.get(rk)) || 0);
  if (n >= 5) return new Response("slow down", { status: 429, headers: cors(req) });
  await env.STATS.put(rk, String(n + 1), { expirationTtl: 3600 });
  const id = `f:${String(9999999999999 - Date.now()).padStart(13, "0")}:${Math.random().toString(36).slice(2, 6)}`;
  const kind = ["change", "add", "bug", "love"].includes(b.kind) ? b.kind : "change";
  await env.STATS.put(id, JSON.stringify({ g: b.g, kind, text, at: new Date().toISOString(), c: clean(req.cf && req.cf.country, 2) }), { expirationTtl: 60 * 60 * 24 * 365 });
  return new Response("ok", { headers: cors(req) });
}

async function dash(env) {
  const days = [];
  for (let i = 0; i < 14; i++) days.push(day(Date.now() - i * 86400000));
  const rows = await Promise.all(days.map(async (d) => [d, JSON.parse((await env.STATS.get(`d:${d}`)) || "{}")]));
  const tot = {};
  const countries = {};
  for (const g of GAMES) tot[g] = { sessions: 0, seconds: 0 };
  for (const [, v] of rows) for (const g of GAMES) if (v[g]) {
    tot[g].sessions += v[g].sessions || 0;
    tot[g].seconds += v[g].seconds || 0;
    for (const [c, n] of Object.entries(v[g].countries || {})) {
      countries[g] = countries[g] || {};
      countries[g][c] = (countries[g][c] || 0) + n;
    }
  }
  const list = await env.STATS.list({ prefix: "f:", limit: 60 });
  const fb = (await Promise.all(list.keys.map((k) => env.STATS.get(k.name)))).map((v) => JSON.parse(v || "{}"));
  const name = { driftlight: "Driftlight", wind: "Wind-Weaver" };
  const mins = (s) => Math.round(s / 60);
  const card = (g) => `<section><h2>${name[g]}</h2><div class="big"><b>${tot[g].sessions}</b><span>players, 14 days</span></div><div class="big"><b>${mins(tot[g].seconds)}</b><span>minutes played</span></div><div class="big"><b>${tot[g].sessions ? (tot[g].seconds / 60 / tot[g].sessions).toFixed(1) : "0"}</b><span>minutes per player</span></div><h3>Where from</h3>${Object.entries(countries[g] || {}).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c, n]) => `<p>${esc(c)} <i>${n}</i></p>`).join("") || "<p>No data yet</p>"}</section>`;
  const table = rows.map(([d, v]) => `<tr><td>${d}</td>${GAMES.map((g) => `<td>${(v[g] && v[g].sessions) || 0}</td><td>${mins((v[g] && v[g].seconds) || 0)}</td>`).join("")}</tr>`).join("");
  const fbHtml = fb.map((f) => `<article><small>${esc(name[f.g] || f.g)} · ${esc(f.kind)} · ${esc((f.at || "").slice(0, 10))} ${f.c ? "· " + esc(f.c) : ""}</small><p>${esc(f.text)}</p></article>`).join("") || "<p>No feedback yet</p>";
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>coralctrl stats</title><style>
:root{color-scheme:dark}body{margin:0;background:#0b0f14;color:#f3ecdc;font:15px/1.5 system-ui,Segoe UI,sans-serif;padding:32px max(18px,6vw)}h1{font:800 22px/1 system-ui;letter-spacing:.3em;text-transform:uppercase;margin:0 0 24px}h2{font:800 14px/1 system-ui;letter-spacing:.24em;text-transform:uppercase;color:#ff8a70;margin:0 0 14px}h3{font:700 11px/1 system-ui;letter-spacing:.24em;text-transform:uppercase;color:#aeb6c2;margin:20px 0 8px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px}section{border:1px solid #27303c;border-radius:8px;padding:20px;background:#10161e}.big{display:flex;align-items:baseline;gap:10px;margin:6px 0}.big b{font:800 34px/1 system-ui}.big span{color:#aeb6c2}p{margin:4px 0}p i{color:#ff8a70;font-style:normal;float:right}table{border-collapse:collapse;width:100%;margin-top:28px}th,td{padding:8px 10px;border-bottom:1px solid #27303c;text-align:right}th:first-child,td:first-child{text-align:left}th{color:#aeb6c2;font-weight:600;font-size:12px;letter-spacing:.1em;text-transform:uppercase}article{border-left:3px solid #ff8a70;padding:6px 14px;margin:12px 0;background:#10161e;border-radius:0 6px 6px 0}article small{color:#aeb6c2}article p{white-space:pre-wrap}</style>
<h1>coralctrl stats</h1><div class="grid">${card("driftlight")}${card("wind")}</div>
<table><tr><th>Day</th><th>Drift players</th><th>min</th><th>Wind players</th><th>min</th></tr>${table}</table>
<h2 style="margin-top:36px">Feedback</h2>${fbHtml}</html>`;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
    if (url.pathname === "/e" && req.method === "POST") return handleEvent(req, env);
    if (url.pathname === "/f" && req.method === "POST") return handleFeedback(req, env);
    if (url.pathname === "/dash") {
      if (!env.DASH_KEY || url.searchParams.get("k") !== env.DASH_KEY) return new Response("Not found", { status: 404 });
      return new Response(await dash(env), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
    }
    return new Response("Not found", { status: 404 });
  },
};
