// Özel günler (süreli görev ve ürünler) ile sesli soru oynatıcısı.
import { OZEL_GOREV, OZEL_HEP, ozelAcik, ozelSirada } from "/ozel.js";
const GUN = 864e5, trGun = (t) => Math.floor((t + 3 * 36e5) / GUN), fark = (t) => trGun(t) - trGun(Date.now());
const tarih = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
const kalan = (e) => { const n = fark(e.son - 1); return n <= 0 ? "Son gün" : `${n + 1} gün kaldı`; };
const renk = (e) => `style="--k1:${e.r[0]};--k2:${e.r[1]}"`;
export function etkinlikBolum(X) {
  const { esc, coin, toast, pageHead, ITEMS, $ } = X;
  const durum = (e) => X.me?.ozel?.find((x) => x.ev === e.ev), hazir = (e) => { const d = durum(e); return d ? [...d.g, d.hep].filter((x) => x.ok && !x.al).length : 0; };
  const satir = (e, ad, v, goal, g, id, gold) => `<div class="task ${g?.al ? "al" : ""}"><div class="grow"><b>${ad}</b><div class="row between"><div class="bar"><i style="transform:scaleX(${v / goal})"></i></div><span class="mute sm">${v} / ${goal}</span></div></div>${g?.al ? '<span class="tag go">Alındı</span>' : g?.ok ? `<button class="btn main claim" data-do="ozelal" data-ev="${e.ev}" data-id="${id}">Ödülü al ${coin(gold)}</button>` : coin(gold)}</div>`;
  const kart = (e) => { const d = durum(e), n = d?.g.filter((x) => x.ok).length ?? 0, urun = e.ids.map((id) => ITEMS.find((i) => i.id === id)).filter(Boolean);
    return `<section class="card stack ozg"><div class="ozb" ${renk(e)}><img src="/kozmetik/ikon/${e.ikon}.webp" alt=""><div><h3>${e.ad}</h3><p>${tarih(e.bas)} – ${tarih(e.son - 1)}</p><b class="tag">${kalan(e)}</b></div></div>
      ${OZEL_GOREV.map((g, i) => satir(e, g.n, d?.g[i].v ?? 0, g.goal, d?.g[i], g.id, g.gold)).join("")}${satir(e, "Üçünü de bitir", n, 3, d?.hep, "hep", OZEL_HEP)}
      <h3>Bu günlere özel ürünler</h3>${X.grid(urun)}<p class="mute sm">Yalnızca bu günlerde satılır. Aldığın ürün hep sende kalır.</p></section>`; };
  const html = () => { const a = ozelAcik(), s = ozelSirada(); return `${pageHead("Özel günler", X.goldBtn())}<div class="stack">${a.map(kart).join("") || '<section class="card"><p class="mute">Şu an süren bir özel gün yok.</p></section>'}
    <section class="card stack"><h3>Sıradaki özel günler</h3>${s.map((e) => `<div class="look ozs" ${renk(e)}><img class="ikon" src="/kozmetik/ikon/${e.ikon}.webp" alt=""><span class="grow"><b>${e.ad}</b><span class="mute sm">${tarih(e.bas)} günü başlıyor</span></span><span class="tag">${fark(e.bas)} gün</span></div>`).join("")}</section></div>`; };
  /** Ana sayfa kartı: süren etkinlik; yoksa iki haftadan yakın olan. */
  const ana = () => { const a = ozelAcik(), e = a.find(hazir) ?? a.at(-1), s = !e && ozelSirada()[0], x = e ?? (s && fark(s.bas) <= 14 ? s : null); if (!x) return ""; const n = e ? hazir(e) : 0; return `<button class="look ozh" ${renk(x)} data-do="page" data-p="ozel"><img class="ikon" src="/kozmetik/ikon/${x.ikon}.webp" alt=""><span class="grow"><b>${e ? `${x.ad} etkinliği` : `${x.ad} yaklaşıyor`}</b><span class="sm">${e ? (n ? "Ödülün hazır" : `Süreli görevler ve ürünler, ${kalan(x).toLocaleLowerCase("tr-TR")}`) : `${fark(x.bas)} gün sonra başlıyor`}</span></span>${n ? '<span class="tag go">Ödülü al</span>' : ""}</button>`; };

  /* ---------- sesli soru ---------- */
  const ses = new Audio(); let hazirla = "", url = "", calan = ""; const kac = {};
  function yukle(src) { if (hazirla === src) return; hazirla = src; ses.pause(); if (url) URL.revokeObjectURL(url); url = ""; fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { if (hazirla === src) url = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })); }).catch(() => {}); }
  const icerik = (id, acik) => { const n = kac[id] ?? 0; return calan === id ? '<button class="btn full" disabled><img src="/kozmetik/ikon/kulaklik.webp" alt="">Çalıyor…</button><p class="mute sm">Dikkatle dinle.</p>' : acik || n < 2 ? `<button class="btn main full" data-do="dinle" data-id="${id}"><img src="/kozmetik/ikon/kulaklik.webp" alt="">${n ? "Bir daha dinle" : "Sesi dinle"}</button><p class="mute sm">${acik ? "Cevap açıklandı, istediğin kadar dinle." : n ? "Son dinleme hakkın." : "Bir kez de tekrar dinleyebilirsin."}</p>` : '<button class="btn full" disabled>Dinleme hakkın bitti</button><p class="mute sm">Şimdi tahminini yaz.</p>'; };
  const ciz = () => { const k = $(".qses"); if (k) k.innerHTML = icerik(k.dataset.id, k.dataset.acik === "1"); };
  const qses = (g, acik) => { if (!g.ses) return ""; const id = g.qid; if (calan && (calan !== id || acik)) { ses.pause(); calan = ""; } yukle(g.ses); return `<div class="qses" data-id="${id}" data-acik="${acik ? 1 : 0}">${icerik(id, acik)}</div>`; };
  const bitti = () => { calan = ""; ciz(); };
  ses.onended = bitti; ses.onerror = () => { if (calan) { const id = calan; kac[id] = Math.max(0, (kac[id] ?? 1) - 1); bitti(); toast("Ses açılmadı. Yeniden dene."); } };
  return {
    ana, qses, sus() { if (calan) { ses.pause(); calan = ""; } },
    hub: [{ p: "ozel", ikon: "takvim", renk: "ozk", ad: "Özel günler", ne: () => { const a = ozelAcik().at(-1), s = ozelSirada()[0]; return a ? `${a.ad}, ${kalan(a).toLocaleLowerCase("tr-TR")}` : `Sırada: ${s.ad}`; } }],
    pages: { ozel: { html, open: async () => { await X.loadMe(); if (X.page === "ozel") X.drawPage(); } } },
    do: {
      async ozelal(b) { b.disabled = true; try { const d = await X.api("/ozel", { ev: b.dataset.ev, ne: b.dataset.id }); X.me = d; X.chime(); X.goldFly(d.odul); toast(`+${d.odul} altın hesabında`); } catch (e) { toast(e.message); } if (X.page === "ozel") X.drawPage(); },
      dinle(b) { const id = b.dataset.id; if (calan) return; kac[id] = (kac[id] ?? 0) + 1; calan = id; ses.src = url || hazirla; ses.currentTime = 0; const p = ses.play(); ciz(); p?.catch((e) => { if (e.name !== "AbortError" && calan === id) ses.onerror(); }); },
    },
  };
}
