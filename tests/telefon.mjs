// Windows denemesinde telefon yerine geçer. Yalnızca yerel sunucuyla çalışır.
const [, , B, cmd, arg] = process.argv; if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(B)) throw new Error("Yerel sunucu gerekli");
const token = crypto.randomUUID().replaceAll("-", "") + "telefon", log = (x) => console.log(JSON.stringify(x));
const api = async (p, b) => (await fetch(B + p, { method: b ? "POST" : "GET", headers: { "x-arena": token }, body: b ? JSON.stringify(b) : undefined })).json();
function room(code, on) { const ws = new WebSocket(`${B.replace("http", "ws")}/api/rooms/${code}/ws`); const send = (m) => ws.send(JSON.stringify(m)); ws.onopen = () => { send({ t: "hello", token }); send({ t: "join", name: "TELEFON" }); }; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === "err") console.error(m.m); if (m.t === "state") on(m.s, send); }; }
setTimeout(() => { console.error("süre doldu"); process.exit(1); }, 90_000);
if (cmd === "katil") room(arg, (s) => { const a = s.players.find((p) => p.name === "ALİ"); if (a && s.players.length > 1) { log({ gold: a.gold, av: a.av, fr: a.fr, n: s.players.length }); process.exit(0); } });
else if (cmd === "kur") { const { code } = await api("/api/rooms", { token }); log({ code }); let named = false, started = false; room(code, (s, send) => { if (!named) { named = true; send({ t: "hostname", name: "TELEFON" }); } if (s.phase === "lobby" && s.players.length > 1 && !started) { started = true; setTimeout(() => send({ t: "start", seen: [] }), 2500); } if (s.phase === "question") { log({ soru: s.game.q ?? true, n: s.players.length }); setTimeout(() => process.exit(0), 15000); } }); }
else if (cmd === "kod") { await api("/api/hesap"); await api("/api/hesap/al", { item: "fr22" }); log({ code: (await api("/api/hesap/tasi", {})).code, gold: (await api("/api/hesap")).gold }); process.exit(0); }
/** Telefonda ad ve şifreyle açılmış, içinde altın olan ikinci bir hesap. */
else if (cmd === "uye") { await api("/api/hesap/esitle", { name: "TELEFONCU", ops: [{ id: "a".repeat(32), t: "aktar", gold: 1500, owned: ["fr22"], sets: [], bag: [], wear: [] }] }); const g = await api("/api/giris/ac", { ad: "Telefoncu", sifre: "arena2026", tel: "05321234567" }); if (g.error) throw new Error(g.error); log({ token, gold: (await api("/api/hesap")).gold }); process.exit(0); }
else if (cmd === "kapat") { const r = await (await fetch(B + "/api/giris/cikhepsi", { method: "POST", headers: { "x-arena": arg }, body: JSON.stringify({ sifre: "arena2026" }) })).json(); log({ token: r.token, error: r.error }); process.exit(0); }
else if (cmd === "bak") { const a = await (await fetch(B + "/api/hesap", { headers: { "x-arena": arg } })).json(); log({ gold: a.gold, av: a.av }); process.exit(0); }
else if (cmd === "gunluk") { const f = async (b) => (await fetch(B + "/api/hesap/gunluk", { method: "POST", headers: { "x-arena": arg }, body: JSON.stringify(b) })).json(); let g = await f({}); while (!g.bitti) g = await f({ day: g.day, i: g.i, v: 100 }); const a = await (await fetch(B + "/api/hesap", { headers: { "x-arena": arg } })).json(); log({ bitti: g.bitti, p: g.p, gold: a.gold }); process.exit(0); }
/** Bilgisayardaki hesapla arkadaş olur ve 5 soruluk gerçek bir maç bitirir (arg: bilgisayardaki hesabın kimliği). */
else if (cmd === "mac") {
  const as = async (t, p, b) => (await fetch(B + p, { method: b ? "POST" : "GET", headers: { "x-arena": t }, body: b ? JSON.stringify(b) : undefined })).json();
  const pc = await as(arg, "/api/hesap/arkadas", {}); await api("/api/hesap/arkadas", { act: "ekle", code: pc.code, name: "TELEFON" });
  const me = await api("/api/hesap"); await as(arg, "/api/hesap/arkadas", { act: "kabul", pid: me.pid });
  const { code } = await api("/api/rooms", { token }), name = (await as(arg, "/api/hesap")).name; let st = "", done = false;
  const join = (t, n, on) => new Promise((ok) => { const ws = new WebSocket(`${B.replace("http", "ws")}/api/rooms/${code}/ws`), send = (m) => ws.send(JSON.stringify(m)); ws.onopen = () => { send({ t: "hello", token: t }); send({ t: "join", name: n }); setTimeout(ok, 700); }; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === "err") console.error(m.m); if (m.t === "state") on(m.s, send); }; });
  const play = (v) => (s, send) => { const g = s.game, p = s.players.find((x) => x.mine); if (s.phase === "question" && p && g.now.includes(p.id)) send({ t: "guess", id: p.id, v: v() }); };
  let host; const a = play(() => 1), b = play(() => 999999);
  await join(token, "TELEFON", (s, send) => { host = send; a(s, send); const k = s.phase + s.game?.round; if (s.phase === "reveal" && k !== st) { st = k; setTimeout(() => send({ t: "next", qid: s.game.qid }), 60); } if (s.phase === "final" && s.game.settled && !done) { done = true; setTimeout(async () => { const x = await as(arg, "/api/hesap"); const f = await as(arg, "/api/hesap/arkadas", { act: "karne", pid: me.pid }); log({ gold: x.gold, sv: x.sv, puan: x.puan.cur, n: f.karne.n }); process.exit(0); }, 400); } });
  await join(arg, name || "ALİ", b); host({ t: "settings", s: { rounds: 5, order: "ayni" } }); setTimeout(() => host({ t: "start", seen: [] }), 300);
}
