// Kahvehane'deki bütün oyunlar. Hepsi aynı işleri bilir: bas, hamle, oto (bekleme), ilerle, bot, gor (bir oyuncunun gördüğü).
import { batak, king, pisti } from "./iskambil.js";
import { okey } from "./okey.js";
export const OYUN = { batak, pisti, king, okey };
export const varsayilan = () => Object.fromEntries(Object.entries(OYUN).map(([k, o]) => [k, Object.fromEntries(Object.entries(o.opts).map(([a, [v]]) => [a, v]))]));
export const kisiSay = (oyun, o) => (oyun === "pisti" ? o.kisi : 4);
export const IDDIA = [0, 25, 50, 100];
