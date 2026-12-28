// Kullanıcı adı, şifre ve telefon kuralları. Sunucu ve arayüz aynı kuralları buradan okur.
export const AD_EN_AZ = 3, AD_EN_COK = 16, SIFRE_EN_AZ = 6, SIFRE_EN_COK = 72;
const HARF = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
/** Işık, IŞIK, isik ve "i ş ı k" aynı kullanıcıdır: girişte büyük harf, Türkçe harf ve boşluk fark etmez, benzer adla başkası gibi görünülemez. */
export const adAnahtar = (s) => String(s ?? "").normalize("NFC").toLocaleLowerCase("tr-TR").replace(/[çğıöşüâîû]/g, (c) => HARF[c]).replace(/\s+/g, "");
export const adTemiz = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
/** Sorun varsa oyuncuya gösterilecek yazıyı, yoksa boş döndürür. */
export function adHata(s) {
  const a = adTemiz(s);
  if ([...a].length < AD_EN_AZ || [...a].length > AD_EN_COK) return `Kullanıcı adı ${AD_EN_AZ} ile ${AD_EN_COK} karakter arasında olmalı.`;
  if (!/^[A-Za-zÇĞİÖŞÜçğıöşüâîûÂÎÛ0-9_. ]+$/.test(a) || !/[a-z]/.test(adAnahtar(a))) return "Kullanıcı adında harf, rakam, nokta ve alt çizgi kullanabilirsin. En az bir harf olmalı.";
  return "";
}
export function sifreHata(s, ad = "") {
  const v = String(s ?? "");
  if (v.length < SIFRE_EN_AZ) return `Şifre en az ${SIFRE_EN_AZ} karakter olmalı.`;
  if (v.length > SIFRE_EN_COK) return "Şifre çok uzun.";
  if (/^(.)\1+$/.test(v) || ["123456", "1234567", "12345678", "123456789", "654321", "qwerty", "sifre123", "password"].includes(v.toLowerCase()) || (ad && adAnahtar(v) === adAnahtar(ad))) return "Bu şifre çok kolay tahmin edilir. Başka bir şifre seç.";
  return "";
}
/** 0532 123 45 67, +90 532…, 532… → 905321234567. Yurt dışı numarası + ile yazılır. Geçersizse null. */
export function telTemiz(s) {
  const ham = String(s ?? "").trim(), d = ham.replace(/\D/g, "");
  if (/^(\+|00)/.test(ham) && !/^(\+|00)\s*90/.test(ham)) { const n = d.replace(/^00/, ""); return /^[1-9]\d{8,14}$/.test(n) ? n : null; }
  const n = d.replace(/^00/, "").replace(/^90(?=\d{10}$)/, "").replace(/^0/, "");
  return /^5\d{9}$/.test(n) ? "90" + n : null;
}
export const telGizli = (t) => (t ? `${t.startsWith("90") ? "0" + t.slice(2, 5) : "+" + t.slice(0, 3)} *** ** ${t.slice(-2)}` : "");
