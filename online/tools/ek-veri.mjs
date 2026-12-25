// Açık veri paketlerini tek dosyada toplar: node tools/ek-veri.mjs <paket klasörü> <çıktı>
// turkey-neighbourhoods (MIT), memleketim-tr-cities (MIT), turkey-map-react (MIT), world-countries (ODbL), all-the-cities (GeoNames CC BY), world-atlas (Natural Earth, kamu malı)
import fs from "node:fs"; import { createRequire } from "node:module";
const [, , D, OUT] = process.argv, req = createRequire(import.meta.url), P = (n) => `${D}/${n}/package`;
const T = await import(P("turkey-neighbourhoods-4.0.3") + "/dist/index.js"), M = JSON.parse(fs.readFileSync(P("memleketim-tr-cities-1.0.0") + "/cities.json"));
const { geography } = req(`${D}/tmr/package/lib/data/geography.js`), { cities } = req(`${D}/tmr/package/lib/data/index.js`);
const slug = (c) => (c.id ?? c.slug), key = Object.keys(geography), iso = Object.fromEntries(key.map((k) => [geography[k].isoCode.slice(3), k]));
const iller = M.map((c) => { const g = geography[iso[c.plate]], shape = cities.find((x) => slug(x) === iso[c.plate]); return { plaka: +c.plate, ad: c.name, ilce: T.getDistrictsByCityCode(c.plate).length, ilce2: c.districtCount, tel: +c.phoneCode, alan: g.areaKm2, komsu: g.neighbors.length, sim: g.neighbors.every((n) => geography[n].neighbors.includes(iso[c.plate])), path: shape?.path }; });
const yol = {}; for (const a of iller) for (const b of iller) if (a.plaka < b.plaka) { const f = (x) => String(x).padStart(2, "0"), d = T.findDistance(f(a.plaka), f(b.plaka)), e = T.findDistance(f(b.plaka), f(a.plaka)); if (d && d === e) yol[`${a.ad}|${b.ad}`] = d; }
const W = JSON.parse(fs.readFileSync(P("world-countries-5.1.0") + (fs.existsSync(P("world-countries-5.1.0") + "/countries.json") ? "/countries.json" : "/dist/countries.json")));
const ulke = W.filter((c) => c.unMember).map((c) => ({ k: c.cca2, n3: c.ccn3, ad: c.translations.tur?.common, alan: c.area, komsu: c.borders.length, tel: c.callingCodes?.length === 1 ? +c.callingCodes[0].slice(1) : c.idd.suffixes?.length === 1 ? +(c.idd.root + c.idd.suffixes[0]).slice(1) : null }));
const C = req(P("all-the-cities-3.1.0")); const sehir = {}; for (const [ad, en, cc] of JSON.parse(fs.readFileSync(new URL("./sehirler.json", import.meta.url)))) { const x = C.filter((c) => c.country === cc && (c.name === en || c.altName === en)).sort((a, b) => b.population - a.population)[0]; if (!x) console.log("şehir yok", en); else sehir[ad] = [...x.loc.coordinates, x.population]; }
const { feature } = req(`${D}/topojson-client-3.1.0/package/dist/topojson-client.js`), topo = JSON.parse(fs.readFileSync(P("world-atlas-2.0.2") + "/countries-50m.json")), harita = {};
for (const f of feature(topo, topo.objects.countries).features) harita[f.id] = f.geometry;
fs.writeFileSync(OUT, JSON.stringify({ iller, yol, ulke, sehir, harita }));
console.log("ilçe uyuşmazlığı", iller.filter((x) => x.ilce !== x.ilce2).length, "| yolu yok", iller.filter((x) => !x.path).map((x) => x.ad), "| komşuluk tek yönlü", iller.filter((x) => !x.sim).map((x) => x.ad), "| alan toplamı", iller.reduce((n, x) => n + x.alan, 0), "| yol", Object.keys(yol).length, "| şehir", Object.keys(sehir).length);
