// Kulüp adlarında kabul edilmeyen sözler. Harf yerine rakam yazmak ve harfleri uzatmak da yakalanır.
const KOK = ["amcik", "amcık", "amina", "amına", "amk", "aminako", "orospu", "orosbu", "pic", "piç", "yarrak", "yarak", "sik", "siktir", "sikis", "sokuk", "got", "göt", "gotveren", "ibne", "pezevenk", "kahpe", "kaltak", "surtuk", "sürtük", "gavat", "yavsak", "yavşak", "serefsiz", "şerefsiz", "dalyarak", "tassak", "taşşak", "porno", "seks", "fuck", "bitch", "nigger", "hitler", "nazi", "terorist", "pkk", "feto", "isid", "deas"];
// Kısa köklerde ı ile i ayrı tutulur: “sıkı” sakıncalı değildir.
// Kısa kökler masum kelimelerin içinde geçer (götürü, pıçak, sikke…); bunlar yalnızca tek başına ya da çekim ekiyle yakalanır.
const KISA = new Set(["pic", "piç", "sik", "got", "göt", "amk", "isid", "deas", "feto", "pkk", "nazi", "seks", "yarak"]);
const sade = (s) => s.toLocaleLowerCase("tr-TR").replace(/[0134578@$!]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "!": "i" })[c]).replace(/[çğıöşüâîû]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[c]);
const EK = "(?:ler|lar|i|in|im|e|a|ci|ici|tir|iyor|eyim|erim|en|enler|ten|le|kafa|os|oglu)?";
export function uygunsuz(ad) {
  const t = sade(ad), soz = sade(ad.toLocaleLowerCase("tr-TR").replace(/ı/g, "|")).split(/[^a-z|]+/).filter(Boolean), tek = (w) => w.replace(/(.)\1+/g, "$1"), bitisik = tek(t.replace(/[^a-z]/g, "")), iAyri = tek(soz.join(""));
  for (const k of new Set(KOK.map(sade))) {
    const kisa = [...KISA].some((x) => sade(x) === k);
    // “sıkışık”, “sıkıştım” masumdur; yalnızca noktalı i ile yazılan yakalanır.
    if (!kisa && bitisik.includes(tek(k)) && (k !== "sikis" || iAyri.includes(k))) return true;
    if (kisa && (soz.some((w) => new RegExp(`^${tek(k)}${EK}$`).test(w.replace(/(.)\1{2,}/g, "$1"))) || (soz.length > 1 && soz.every((w) => w.length === 1) && bitisik.includes(tek(k))))) return true;
  }
  return false;
}
