/* Myanmar Calendar — self-contained web app.
   Calendar conversion follows the mmcal algorithm by Dr Yan Naing Aye
   ("Algorithm, Program and Calculation of Myanmar Calendar", MIT). */
'use strict';

/* ================= Myanmar calendar core (mmcal-based) ================= */
const SY = 1577917828 / 4320000;    // solar year (days)
const LM = 1577917828 / 53433336;   // lunar month (days)
const MO = 1954168.050623;          // Julian day of Myanmar year 0

/* Calculation eras (mmcal): WO = watat offset, NM = number of months,
   fme = full-moon-day exceptions [year, adjustment],
   wte = watat exceptions [year, watat] */
const ERAS = [
  { eid: 1.1, begin: -999, WO: -1.1,  NM: -1, fme: [[205,1],[246,-1],[272,-1],[304,-1],[343,-1],[372,-1],[410,-1],[450,-1],[483,-1],[529,-1],[575,-1]], wte: [] },
  { eid: 1.2, begin: 798,  WO: -1.1,  NM: -1, fme: [], wte: [] },
  { eid: 1.3, begin: 1100, WO: -0.85, NM: -1, fme: [], wte: [] },
  { eid: 2,   begin: 1217, WO: -1,    NM: 4,  fme: [[1261,-1]], wte: [[1263,1],[1264,0]] },
  { eid: 2,   begin: 1264, WO: -0.85, NM: 4,  fme: [[1261,-1]], wte: [[1263,1],[1264,0]] },
  { eid: 3,   begin: 1312, WO: -0.5,  NM: 8,  fme: [[1377,1]],  wte: [[1344,1],[1345,0]] }
];
function chkEra(my) {
  let era = ERAS[0];
  for (const e of ERAS) if (my >= e.begin) era = e;
  return era;
}
/* Full-moon day of 2nd Waso (fm) and whether the year is watat. */
function calWatat(my) {
  const e = chkEra(my);
  const TA = (SY / 12 - LM) * (12 - e.NM);          // threshold to adjust
  let ed = (SY * (my + 3739)) % LM;                 // excess days
  if (ed < TA) ed += LM;
  let fm = Math.round(SY * my + MO - ed + 4.5 * LM + e.WO);
  let watat = 0;
  if (e.eid >= 2) {
    const TW = LM - (SY / 12 - LM) * e.NM;          // watat threshold
    if (ed >= TW) watat = 1;
  } else {
    watat = Math.floor(((my * 7 + 2) % 19) / 12);   // Metonic cycle
  }
  for (const [y, w] of e.wte) if (y === my) watat = w;
  if (watat > 0) for (const [y, adj] of e.fme) if (y === my) fm += adj;
  return { fm, watat };
}
/* Year info: myt 0 common / 1 little watat / 2 big watat,
   tg1 = Julian day of 1 Tagu. */
function calMy(my) {
  const y2 = calWatat(my);
  let myt = y2.watat, yd = 0, y1;
  do { yd++; y1 = calWatat(my - yd); } while (y1.watat === 0 && yd < 3);
  let fm;
  if (myt > 0) {
    const nd = (y2.fm - y1.fm) % 354;
    myt = Math.floor(nd / 31) + 1;
    fm = y2.fm;
  } else {
    fm = y1.fm + 354 * yd;
  }
  const tg1 = y1.fm + 354 * yd - 102;
  const ydLen = 354 + (myt > 0 ? 30 : 0) + (myt === 2 ? 1 : 0);
  return { myt, tg1, fm, yd: ydLen, mml: myt === 2 ? 30 : 29 };
}
/* Months in sequence. id: Tagu1 Kason2 Nayon3 1stWaso0 2ndWaso/Waso4
   Wagaung5 Tawthalin6 Thadingyut7 Tazaungmon8 Nadaw9 Pyatho10 Tabodwe11 Tabaung12 */
function monthSeq(my) {
  const { myt } = calMy(my);
  const seq = [{ id: 1, len: 29 }, { id: 2, len: 30 }, { id: 3, len: myt === 2 ? 30 : 29 }];
  if (myt > 0) seq.push({ id: 0, len: 30 });
  seq.push(
    { id: 4, len: 30 }, { id: 5, len: 29 }, { id: 6, len: 30 },
    { id: 7, len: 29 }, { id: 8, len: 30 }, { id: 9, len: 29 },
    { id: 10, len: 30 }, { id: 11, len: 29 }, { id: 12, len: 30 }
  );
  return seq;
}
function monthLength(my, mm) {
  const s = monthSeq(my).find(m => m.id === mm);
  return s ? s.len : 30;
}
/* Gregorian <-> Julian day number */
function w2j(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000) + 2440588; }
function j2w(jd) {
  const dt = new Date((jd - 2440588) * 86400000);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), wd: dt.getUTCDay() };
}
/* Julian day -> Myanmar date (mmcal j2m). wd: 0=Sat 1=Sun ... 6=Fri.
   mm 13/14 = late Tagu / late Kason at the end of a Myanmar year. */
function j2m(jd) {
  jd = Math.floor(jd);
  const my = Math.floor((jd - 0.5 - MO) / SY);
  const yo = calMy(my);
  let dd = jd - yo.tg1 + 1;
  const b = Math.floor(yo.myt / 2);
  const c = Math.floor(1 / (yo.myt + 1));
  const yearLength = 354 + (1 - c) * 30 + b;
  const monthType = Math.floor((dd - 1) / yearLength);
  dd -= monthType * yearLength;
  const a = Math.floor((dd + 423) / 512);
  let mm = Math.floor((dd - b * a + c * a * 30 + 29.26) / 29.544);
  const e = Math.floor((mm + 12) / 16);
  const f = Math.floor((mm + 11) / 16);
  const md = dd - Math.floor(29.544 * mm - 29.26) - b * e + c * f * 30;
  mm += f * 3 - e * 4;
  let mlen = 30 - (mm % 2);
  if (mm === 3) mlen += Math.floor(yo.myt / 2);
  const mp = Math.floor((md + 1) / 16) + Math.floor(md / 16) + Math.floor(md / mlen);
  const fd = md - 15 * Math.floor(md / 16);
  const wd = ((jd + 2) % 7 + 7) % 7;
  const sabbath = (md === 8 || md === 15 || md === 23 || md === mlen) ? 1 : 0;
  return { my, mm, md, mlen, myt: yo.myt, wd, mp, fd, sabbath, jd };
}
/* Myanmar date -> Julian day. Tagu/Kason of year `my` fall just before
   Thingyan of that year (j2m labels those days with the previous year). */
function m2j(my, mm, md) {
  const yo = calMy(my);
  let off = 0;
  for (const s of monthSeq(my)) {
    if (s.id === mm) break;
    off += s.len;
  }
  let jd = yo.tg1 + off + md - 1;
  const key = r => {
    const rmy = (r.mm <= 2 && r.jd >= calMy(r.my + 1).tg1 && r.jd < thingyan(r.my + 1).newYear) ? r.my + 1 : r.my;
    const seq = monthSeq(rmy).map(s => s.id);
    return rmy * 10000 + seq.indexOf(r.mm > 12 ? r.mm - 12 : r.mm) * 100 + r.md;
  };
  const target = my * 10000 + monthSeq(my).map(s => s.id).indexOf(mm) * 100 + md;
  for (let i = 0; i < 4 && key(j2m(jd)) !== target; i++) jd += key(j2m(jd)) < target ? 1 : -1;
  return jd;
}
/* Thingyan for the Myanmar new year `my` (falls in Gregorian year my+638) */
function thingyan(my) {
  const ja = SY * my + MO;
  const atat = Math.floor(ja);
  const akya = Math.floor(ja - (my >= 1312 ? 2.169918982 : 2.1675));
  return { akya, atat, newYear: atat + 1 };
}
/* Astrological days (mmcal cal_astro subset) */
function astro(m) {
  let mm = m.mm; if (mm <= 0) mm = 4;                // 1st Waso counts as Waso
  const wd = m.wd;
  const m1 = mm % 4;
  const wd1 = Math.floor(m1 / 2) + 4;
  const wd2 = ((1 - Math.floor(m1 / 2)) + (m1 % 2)) * (1 + 2 * (m1 % 2));
  const yatyaza = (wd === wd1 || wd === wd2) ? 1 : 0;
  const wda = [1, 3, 3, 0, 2, 1, 2];
  let pyathada = 0;
  if (m1 === wda[wd]) pyathada = 1;
  if (m1 === 0 && wd === 4) pyathada = 2;            // afternoon pyathada
  const mahabote = ((m.my - wd) % 7 + 7) % 7;
  const nakhat = ((m.my % 3) + 3) % 3;
  // Naga head direction by month group (traditional rhyme):
  // Tagu-Nayon west, Waso-Tawthalin north, Thadingyut-Nadaw east, Pyatho-Tabaung south
  const nagahle = Math.floor(((mm - 1) % 12) / 3);   // 0 W, 1 N, 2 E, 3 S
  return { yatyaza, pyathada, mahabote, nakhat, nagahle };
}

/* ================= Names ================= */
const MM_MONTHS = { 0: 'ပထမဝါဆို', 1: 'တန်ခူး', 2: 'ကဆုန်', 3: 'နယုန်', 4: 'ဝါဆို', 5: 'ဝါခေါင်', 6: 'တော်သလင်း', 7: 'သီတင်းကျွတ်', 8: 'တန်ဆောင်မုန်း', 9: 'နတ်တော်', 10: 'ပြာသို', 11: 'တပို့တွဲ', 12: 'တပေါင်း', 13: 'နှောင်းတန်ခူး', 14: 'နှောင်းကဆုန်' };
const WD_MY = ['တနင်္ဂနွေ', 'တနင်္လာ', 'အင်္ဂါ', 'ဗုဒ္ဓဟူး', 'ကြာသပတေး', 'သောကြာ', 'စနေ']; // by JS getDay
const NAYNAN = ['ဂဠုန်', 'ကျား', 'ခြင်္သေ့', 'ဆင်', 'ကြွက်', 'ပူး', 'နဂါး'];               // by JS getDay
const MAHABOTE = ['ဘင်္ဂ', 'အထွန်း', 'ရာဇ', 'အဓိပတိ', 'မရဏ', 'သိုက်', 'ပုတိ'];
const NAKHAT = ['လူ', 'နတ်', 'ဘီလူး'];
const NAGA_DIR = ['အနောက်', 'မြောက်', 'အရှေ့', 'တောင်'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EN_MONTHS_S = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EN_WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MY_DIGITS = '၀၁၂၃၄၅၆၇၈၉';
function myNum(n) { return String(n).split('').map(c => MY_DIGITS[c] !== undefined && /\d/.test(c) ? MY_DIGITS[+c] : c).join(''); }
function enDate(jd) { const w = j2w(jd); return EN_WD[w.wd] + ', ' + w.d + ' ' + EN_MONTHS[w.m - 1] + ' ' + w.y; }
function enDateShort(jd) { const w = j2w(jd); return w.d + ' ' + EN_MONTHS_S[w.m - 1] + ' ' + w.y; }
function phaseText(m) {
  if (m.mp === 1) return 'လပြည့်နေ့';
  if (m.mp === 3) return 'လကွယ်နေ့';
  return (m.mp === 0 ? 'လဆန်း ' : 'လဆုတ် ') + myNum(m.fd) + ' ရက်';
}
function myDateText(m) {
  return myNum(m.my) + ' ခုနှစ် ' + MM_MONTHS[m.mm] + (m.mp === 1 ? 'လပြည့်နေ့' : m.mp === 3 ? 'လကွယ်နေ့' : (m.mp === 0 ? 'လဆန်း ' : 'လဆုတ် ') + myNum(m.fd) + ' ရက်');
}
function todayJd() { const n = new Date(); return w2j(n.getFullYear(), n.getMonth() + 1, n.getDate()); }

/* ================= Festivals (47) ================= */
/* Exact-date tables for festivals on other calendars. Eid/Ramadan dates
   follow moon sighting and may shift by one day from the official
   announcement. */
const DATE_TABLES = {
  cny:     { 2025: [1, 29], 2026: [2, 17], 2027: [2, 6],  2028: [1, 26], 2029: [2, 13], 2030: [2, 3] },
  eidFitr: { 2025: [3, 31], 2026: [3, 20], 2027: [3, 10], 2028: [2, 27], 2029: [2, 16], 2030: [2, 5] },
  eidAdha: { 2025: [6, 7],  2026: [5, 27], 2027: [5, 17], 2028: [5, 6],  2029: [4, 25], 2030: [4, 14] },
  diwali:  { 2025: [10, 20], 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 25] },
  ramadan: { 2025: [3, 1],  2026: [2, 18], 2027: [2, 8],  2028: [1, 28], 2029: [1, 16], 2030: [1, 6] }
};
const CATS = { buddhist: 'ဗုဒ္ဓဘာသာ', ethnic: 'တိုင်းရင်းသား', other: 'အခြားဘာသာ', national: 'အမျိုးသားနေ့' };
/* rule: {t:'fixed',m,d} {t:'mm',mm,md} {t:'thingyan',part} {t:'table',key} {t:'easter',off} */
const FESTIVALS = [
  // ---- Buddhist ----
  { name: 'သင်္ကြန်ပွဲတော်', cat: 'buddhist', rule: { t: 'thingyan', part: 'akya' }, ruleText: 'သင်္ကြန်အကျနေ့', desc: 'မြန်မာ့နှစ်သစ်ကူး ရေသဘင်ပွဲတော်။ အကြို၊ အကျ၊ အကြတ်၊ အတက်နေ့များ ပါဝင်သည်။' },
  { name: 'မြန်မာနှစ်ဆန်းတစ်ရက်', cat: 'buddhist', rule: { t: 'thingyan', part: 'newYear' }, ruleText: 'သင်္ကြန်အတက်နေ့ နောက်ရက်', desc: 'မြန်မာသက္ကရာဇ် နှစ်သစ် စတင်သောနေ့။ ဘုရားကျောင်းကန်များတွင် ကုသိုလ်ပြုကြသည်။' },
  { name: 'ကဆုန်လပြည့် ဗုဒ္ဓနေ့', cat: 'buddhist', rule: { t: 'mm', mm: 2, md: 15 }, ruleText: 'ကဆုန်လပြည့်နေ့', desc: 'မြတ်စွာဘုရား ဖွားမြင်၊ ဘုရားဖြစ်၊ ပရိနိဗ္ဗာန်စံသော နေ့ထူးနေ့မြတ်။ ဗောဓိညောင်ပင် ရေလောင်းပွဲ ကျင်းပသည်။' },
  { name: 'နယုန်လပြည့် မဟာသမယပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 3, md: 15 }, ruleText: 'နယုန်လပြည့်နေ့', desc: 'မဟာသမယသုတ် ဟောကြားတော်မူသောနေ့ကို အထိမ်းအမှတ်ပြုသော ပွဲတော်။' },
  { name: 'ဝါဆိုလပြည့် ဓမ္မစကြာနေ့', cat: 'buddhist', rule: { t: 'mm', mm: 4, md: 15 }, ruleText: 'ဝါဆိုလပြည့်နေ့', desc: 'ဓမ္မစကြာတရားဦး ဟောကြားသောနေ့။ ရဟန်းတော်များ ဝါဆိုဝါကပ် စတင်သောနေ့ ဖြစ်သည်။' },
  { name: 'ဝါခေါင်လပြည့် မေတ္တာအခါတော်ပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 5, md: 15 }, ruleText: 'ဝါခေါင်လပြည့်နေ့', desc: 'မေတ္တာသုတ် ဟောကြားခြင်းကို အထိမ်းအမှတ်ပြုပြီး စာရေးတံမဲ ပွဲတော်များ ကျင်းပသည်။' },
  { name: 'တော်သလင်းလပြည့် ဂရုဓမ္မပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 6, md: 15 }, ruleText: 'တော်သလင်းလပြည့်နေ့', desc: 'ငါးပါးသီလ ဆောက်တည်ခြင်းကို အလေးပေးသော ဂရုဓမ္မ အခါတော်နေ့။' },
  { name: 'သီတင်းကျွတ်လပြည့် အဘိဓမ္မာနေ့', cat: 'buddhist', rule: { t: 'mm', mm: 7, md: 15 }, ruleText: 'သီတင်းကျွတ်လပြည့်နေ့', desc: 'မြတ်စွာဘုရား တာဝတိံသာမှ ဆင်းသက်တော်မူသောနေ့။ ဆီမီးထွန်းပွဲနှင့် လူကြီးသူမ ကန်တော့ပွဲများ ကျင်းပသည်။' },
  { name: 'ကျိုက်ထီးရိုးဘုရားပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 7, md: 15 }, ruleText: 'သီတင်းကျွတ်လပြည့်နေ့ စတင်', desc: 'ကျိုက်ထီးရိုးစေတီတော် ဘုရားပွဲရာသီ စတင်ဖွင့်လှစ်သောနေ့ (ကဆုန်လပြည့်အထိ)။' },
  { name: 'တန်ဆောင်မုန်းလပြည့် ကထိန်ပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 8, md: 15 }, ruleText: 'တန်ဆောင်မုန်းလပြည့်နေ့', desc: 'ကထိန်သင်္ကန်း ကပ်လှူပွဲ အထွတ်အထိပ်နေ့။ ပံ့သကူ ပစ်ခြင်းဓလေ့လည်း ရှိသည်။' },
  { name: 'တန်ဆောင်တိုင်ပွဲတော်', cat: 'buddhist', rule: { t: 'mm', mm: 8, md: 15 }, ruleText: 'တန်ဆောင်မုန်းလပြည့်နေ့', desc: 'ဆီမီးထွန်း ပွဲတော်။ မီးပုံးပျံများ လွှတ်တင်ပြီး မြို့ရွာအနှံ့ ကျင်းပကြသည်။' },
  { name: 'နတ်တော်လပြည့် စာဆိုတော်ပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 9, md: 15 }, ruleText: 'နတ်တော်လပြည့်နေ့', desc: 'စာဆိုတော်များ၏ ကျေးဇူးကို ဂုဏ်ပြုသော စာပေပွဲတော်။' },
  { name: 'မဟာမုနိဘုရားပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 11, md: 15 }, ruleText: 'တပို့တွဲလပြည့်နေ့', desc: 'မန္တလေး မဟာမုနိရုပ်ရှင်တော်မြတ်ကြီး ဘုရားပွဲ။' },
  { name: 'ရွှေတိဂုံဘုရားပွဲ', cat: 'buddhist', rule: { t: 'mm', mm: 12, md: 15 }, ruleText: 'တပေါင်းလပြည့်နေ့', desc: 'ရန်ကုန် ရွှေတိဂုံစေတီတော်ကြီး ဘုရားပွဲ အထွတ်အထိပ်နေ့။' },
  // ---- Ethnic ----
  { name: 'ကရင်နှစ်သစ်ကူးနေ့', cat: 'ethnic', rule: { t: 'mm', mm: 10, md: 1 }, ruleText: 'ပြာသိုလဆန်း ၁ ရက်', desc: 'ကရင်လူမျိုးတို့၏ နှစ်သစ်ကူးပွဲ။ ဒုံးယိမ်းအက၊ ရိုးရာဝတ်စုံများဖြင့် ကျင်းပကြသည်။ ရုံးပိတ်ရက် ဖြစ်သည်။' },
  { name: 'ကချင်ပြည်နယ်နေ့ / မနောပွဲ', cat: 'ethnic', rule: { t: 'fixed', m: 1, d: 10 }, ruleText: '10 January', desc: 'ကချင်ပြည်နယ်နေ့နှင့် ရိုးရာ မနောကပွဲ ကျင်းပသောနေ့။' },
  { name: 'နာဂနှစ်သစ်ကူးပွဲ', cat: 'ethnic', rule: { t: 'fixed', m: 1, d: 15 }, ruleText: '15 January', desc: 'နာဂလူမျိုးတို့၏ နှစ်သစ်ကူးပွဲတော် အဓိကနေ့။' },
  { name: 'ကယားပြည်နယ်နေ့', cat: 'ethnic', rule: { t: 'fixed', m: 1, d: 15 }, ruleText: '15 January', desc: 'ကယားပြည်နယ် တည်ထောင်ခြင်းကို အထိမ်းအမှတ်ပြုသောနေ့။' },
  { name: 'ရှမ်းအမျိုးသားနေ့', cat: 'ethnic', rule: { t: 'fixed', m: 2, d: 7 }, ruleText: '7 February', desc: 'ရှမ်းလူမျိုးတို့၏ အမျိုးသားနေ့။' },
  { name: 'ချင်းအမျိုးသားနေ့', cat: 'ethnic', rule: { t: 'fixed', m: 2, d: 20 }, ruleText: '20 February', desc: 'ချင်းလူမျိုးတို့၏ အမျိုးသားနေ့။ ရိုးရာဝါးညှပ်အကများဖြင့် ကျင်းပကြသည်။' },
  { name: 'မွန်အမျိုးသားနေ့', cat: 'ethnic', rule: { t: 'mm', mm: 11, md: 16 }, ruleText: 'တပို့တွဲလဆုတ် ၁ ရက်', desc: 'မွန်လူမျိုးတို့၏ အမျိုးသားနေ့။' },
  { name: 'ရခိုင်ပြည်နယ်နေ့', cat: 'ethnic', rule: { t: 'fixed', m: 12, d: 15 }, ruleText: '15 December', desc: 'ရခိုင်ပြည်နယ် တည်ထောင်ခြင်းကို အထိမ်းအမှတ်ပြုသောနေ့။' },
  { name: 'အခါနှစ်သစ်ကူးပွဲ', cat: 'ethnic', rule: { t: 'fixed', m: 12, d: 28 }, ruleText: '28 December', desc: 'အခါလူမျိုးတို့၏ နှစ်သစ်ကူးပွဲနှင့် အခါအမျိုးသားနေ့ (ကျိုင်းတုံ)။' },
  { name: 'လီဆူနှစ်သစ်ကူးပွဲ', cat: 'ethnic', rule: { t: 'table', key: 'cny' }, ruleText: 'တရုတ်နှစ်သစ်ကူးရက်နှင့် တူညီ', desc: 'လီဆူလူမျိုးတို့၏ နှစ်သစ်ကူးပွဲ (မြစ်ကြီးနားတွင် အကြီးအကျယ် ကျင်းပသည်)။' },
  { name: 'လားဟူနှစ်သစ်ကူးပွဲ', cat: 'ethnic', rule: { t: 'table', key: 'cny' }, ruleText: 'တရုတ်နှစ်သစ်ကူးရက်ဝန်းကျင်', desc: 'လားဟူလူမျိုးတို့၏ နှစ်သစ်ကူးပွဲတော်။' },
  { name: 'ကိုးကန့်နှစ်သစ်ကူးပွဲ', cat: 'ethnic', rule: { t: 'table', key: 'cny' }, ruleText: 'တရုတ်နှစ်သစ်ကူးရက်နှင့် တူညီ', desc: 'ကိုးကန့်လူမျိုးတို့၏ နှစ်သစ်ကူးပွဲတော်။' },
  { name: 'ဖောင်တော်ဦးဘုရားပွဲ', cat: 'ethnic', rule: { t: 'mm', mm: 7, md: 15 }, ruleText: 'သီတင်းကျွတ်လပြည့်နေ့', desc: 'အင်းလေးကန် ဖောင်တော်ဦးဘုရား လှည့်လည်ပူဇော်ပွဲ အထွတ်အထိပ်နေ့။' },
  { name: 'တောင်ကြီးတန်ဆောင်တိုင်ပွဲ', cat: 'ethnic', rule: { t: 'mm', mm: 8, md: 15 }, ruleText: 'တန်ဆောင်မုန်းလပြည့်နေ့', desc: 'ရှမ်းပြည်နယ် တောင်ကြီးမြို့ မီးပုံးပျံပွဲတော် အထွတ်အထိပ်နေ့။' },
  { name: 'ပအိုဝ်းအမျိုးသားနေ့', cat: 'ethnic', rule: { t: 'mm', mm: 12, md: 15 }, ruleText: 'တပေါင်းလပြည့်နေ့', desc: 'ပအိုဝ်းလူမျိုးတို့၏ အမျိုးသားနေ့။' },
  { name: 'တအာင်းပလောင်နှစ်သစ်ကူး', cat: 'ethnic', rule: { t: 'mm', mm: 10, md: 1 }, ruleText: 'ပြာသိုလဆန်း ၁ ရက်', desc: 'တအာင်း (ပလောင်) လူမျိုးတို့၏ နှစ်သစ်ကူးပွဲတော်။' },
  // ---- Other religions ----
  { name: 'Eid al-Fitr (ဝါကျွတ်ပွဲ)', cat: 'other', rule: { t: 'table', key: 'eidFitr' }, ruleText: 'ရမ်ဇာန်လအပြီး', desc: 'အစ္စလာမ်ဘာသာဝင်တို့၏ ဝါကျွတ်ပွဲတော်။ လကြည့်၍ သတ်မှတ်သောကြောင့် တရားဝင်ကြေညာချက်အရ တစ်ရက် ရွေ့နိုင်သည်။' },
  { name: 'Eid al-Adha (ကုရ်ဘာနီပွဲ)', cat: 'other', rule: { t: 'table', key: 'eidAdha' }, ruleText: 'ဟဂျ်ရာသီ', desc: 'အစ္စလာမ်ဘာသာဝင်တို့၏ ကုရ်ဘာနီပွဲတော်။ လကြည့်၍ သတ်မှတ်သောကြောင့် တရားဝင်ကြေညာချက်အရ တစ်ရက် ရွေ့နိုင်သည်။' },
  { name: 'ရမ်ဇာန်ဥပုသ်လအစ', cat: 'other', rule: { t: 'table', key: 'ramadan' }, ruleText: 'ရမ်ဇာန် ၁ ရက်', desc: 'အစ္စလာမ်ဘာသာဝင်တို့၏ ဥပုသ်လ စတင်သောနေ့။ လကြည့်၍ သတ်မှတ်သောကြောင့် တစ်ရက် ရွေ့နိုင်သည်။' },
  { name: 'ခရစ်စမတ်နေ့', cat: 'other', rule: { t: 'fixed', m: 12, d: 25 }, ruleText: '25 December', desc: 'ခရစ်ယာန်ဘာသာဝင်တို့၏ ယေရှုခရစ် မွေးနေ့ပွဲတော်။ ရုံးပိတ်ရက် ဖြစ်သည်။' },
  { name: 'Good Friday', cat: 'other', rule: { t: 'easter', off: -2 }, ruleText: 'Easter မတိုင်မီ သောကြာ', desc: 'ခရစ်ယာန်ဘာသာဝင်တို့၏ ဝတ်ပြုဆုတောင်းသောနေ့။' },
  { name: 'Easter Sunday', cat: 'other', rule: { t: 'easter', off: 0 }, ruleText: 'နွေဦး တနင်္ဂနွေ', desc: 'ခရစ်ယာန်ဘာသာဝင်တို့၏ ရှင်ပြန်ထမြောက်ပွဲတော်။' },
  { name: 'ဒီပါဝလီပွဲ', cat: 'other', rule: { t: 'table', key: 'diwali' }, ruleText: 'တန်ဆောင်မုန်းလဝန်းကျင်', desc: 'ဟိန္ဒူဘာသာဝင်တို့၏ အလင်းပွဲတော်။ မကောင်းမှုအပေါ် ကောင်းမှုအောင်ပွဲခံခြင်းကို ကိုယ်စားပြုသည်။ ရုံးပိတ်ရက် ဖြစ်သည်။' },
  { name: 'တရုတ်နှစ်သစ်ကူးပွဲ', cat: 'other', rule: { t: 'table', key: 'cny' }, ruleText: 'တရုတ်ပြက္ခဒိန် နှစ်သစ်', desc: 'တရုတ်လူမျိုးတို့၏ နှစ်သစ်ကူးပွဲတော်။ နဂါးအက၊ ခြင်္သေ့အကများဖြင့် ကျင်းပကြသည်။' },
  // ---- National days ----
  { name: 'နိုင်ငံတကာ နှစ်သစ်ကူးနေ့', cat: 'national', rule: { t: 'fixed', m: 1, d: 1 }, ruleText: '1 January', desc: 'ခရစ်နှစ် နှစ်သစ်ကူးနေ့။ ရုံးပိတ်ရက် ဖြစ်သည်။' },
  { name: 'လွတ်လပ်ရေးနေ့', cat: 'national', rule: { t: 'fixed', m: 1, d: 4 }, ruleText: '4 January', desc: '4 January 1948 နေ့တွင် မြန်မာနိုင်ငံ လွတ်လပ်ရေး ရရှိခဲ့ခြင်းကို အထိမ်းအမှတ်ပြုသောနေ့။ ရုံးပိတ်ရက် ဖြစ်သည်။' },
  { name: 'ပြည်ထောင်စုနေ့', cat: 'national', rule: { t: 'fixed', m: 2, d: 12 }, ruleText: '12 February', desc: 'ပင်လုံစာချုပ် လက်မှတ်ရေးထိုးသောနေ့ကို အထိမ်းအမှတ်ပြုသောနေ့။' },
  { name: 'တောင်သူလယ်သမားနေ့', cat: 'national', rule: { t: 'fixed', m: 3, d: 2 }, ruleText: '2 March', desc: 'တောင်သူလယ်သမားများ၏ အခန်းကဏ္ဍကို ဂုဏ်ပြုသောနေ့။' },
  { name: 'တပ်မတော်နေ့', cat: 'national', rule: { t: 'fixed', m: 3, d: 27 }, ruleText: '27 March', desc: 'ဖက်ဆစ်တော်လှန်ရေးနေ့ကို အထိမ်းအမှတ်ပြုသော တပ်မတော်နေ့။' },
  { name: 'အလုပ်သမားနေ့', cat: 'national', rule: { t: 'fixed', m: 5, d: 1 }, ruleText: '1 May', desc: 'နိုင်ငံတကာ အလုပ်သမားနေ့။' },
  { name: 'မြန်မာအမျိုးသမီးများနေ့', cat: 'national', rule: { t: 'fixed', m: 7, d: 3 }, ruleText: '3 July', desc: 'မြန်မာအမျိုးသမီးများ၏ အခန်းကဏ္ဍကို ဂုဏ်ပြုသောနေ့။' },
  { name: 'အာဇာနည်နေ့', cat: 'national', rule: { t: 'fixed', m: 7, d: 19 }, ruleText: '19 July', desc: 'ဗိုလ်ချုပ်အောင်ဆန်းနှင့် အာဇာနည်ခေါင်းဆောင်ကြီးများ ကျဆုံးသောနေ့ကို အောက်မေ့သောနေ့။' },
  { name: 'အမျိုးသားနေ့', cat: 'national', rule: { t: 'mm', mm: 8, md: 25 }, ruleText: 'တန်ဆောင်မုန်းလဆုတ် ၁၀ ရက်', desc: '1920 တက္ကသိုလ်ကျောင်းသားများ သပိတ်မှောက်သောနေ့ကို အထိမ်းအမှတ်ပြုသောနေ့။' }
];
function easterJd(gy) { // Gregorian computus
  const a = gy % 19, b = Math.floor(gy / 100), c = gy % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * mm + 114) / 31);
  const day = ((h + l - 7 * mm + 114) % 31) + 1;
  return w2j(gy, month, day);
}
function tableDate(key, gy) {
  const t = DATE_TABLES[key];
  if (t[gy]) return w2j(gy, t[gy][0], t[gy][1]);
  const years = Object.keys(t).map(Number).sort((x, y) => x - y);
  const near = gy < years[0] ? years[0] : years[years.length - 1];
  const base = w2j(near, t[near][0], t[near][1]);
  const shift = (key === 'cny' || key === 'diwali') ? 365 : 354; // approx outside table
  return base + (gy - near) * shift;
}
function festivalJdInYear(f, gy) {
  const r = f.rule;
  if (r.t === 'fixed') return w2j(gy, r.m, r.d);
  if (r.t === 'table') return tableDate(r.key, gy);
  if (r.t === 'easter') return easterJd(gy) + r.off;
  if (r.t === 'thingyan') return thingyan(gy - 638)[r.part];
  if (r.t === 'mm') {
    for (const my of [gy - 638, gy - 639, gy - 637]) {
      const jd = m2j(my, r.mm, r.md);
      if (j2w(jd).y === gy) return jd;
    }
    return m2j(gy - 638, r.mm, r.md);
  }
  return null;
}
function nextFestivalJd(f, fromJd) {
  const gy = j2w(fromJd).y;
  let best = null;
  for (let y = gy - 1; y <= gy + 2; y++) {
    const jd = festivalJdInYear(f, y);
    if (jd !== null && jd >= fromJd && (best === null || jd < best)) best = jd;
  }
  return best;
}
/* ================= Public holidays ================= */
function holidaysInYear(gy) {
  const out = [];
  const add = (jd, name) => { if (j2w(jd).y === gy) out.push({ jd, name }); };
  const mmDay = (mm, md) => festivalJdInYear({ rule: { t: 'mm', mm, md } }, gy);
  add(w2j(gy, 1, 1), 'နိုင်ငံတကာ နှစ်သစ်ကူးနေ့');
  add(w2j(gy, 1, 4), 'လွတ်လပ်ရေးနေ့');
  add(mmDay(10, 1), 'ကရင်နှစ်သစ်ကူးနေ့');
  add(w2j(gy, 2, 12), 'ပြည်ထောင်စုနေ့');
  add(tableDate('cny', gy), 'တရုတ် နှစ်သစ်ကူးနေ့');
  add(w2j(gy, 3, 2), 'တောင်သူလယ်သမားနေ့');
  add(mmDay(12, 15), 'တပေါင်းလပြည့်နေ့');
  add(w2j(gy, 3, 27), 'တပ်မတော်နေ့');
  const th = thingyan(gy - 638);
  add(th.akya - 1, 'သင်္ကြန် အကြိုနေ့');
  add(th.akya, 'သင်္ကြန် အကျနေ့');
  for (let jd = th.akya + 1; jd < th.atat; jd++) add(jd, 'သင်္ကြန် အကြတ်နေ့');
  add(th.atat, 'သင်္ကြန် အတက်နေ့');
  add(th.newYear, 'နှစ်ဆန်းတစ်ရက်နေ့');
  add(w2j(gy, 5, 1), 'အလုပ်သမားနေ့');
  add(mmDay(2, 15), 'ကဆုန်လပြည့် ဗုဒ္ဓနေ့');
  add(tableDate('eidFitr', gy), 'Eid al-Fitr (ဝါကျွတ်ပွဲ)');
  add(tableDate('eidAdha', gy), 'Eid al-Adha (ကုရ်ဘာနီပွဲ)');
  add(mmDay(4, 15), 'ဝါဆိုလပြည့်နေ့');
  add(w2j(gy, 7, 19), 'အာဇာနည်နေ့');
  add(mmDay(7, 15), 'သီတင်းကျွတ်လပြည့်နေ့');
  add(mmDay(7, 15) + 1, 'သီတင်းကျွတ် ရုံးပိတ်ရက်');
  add(tableDate('diwali', gy), 'ဒီပါဝလီနေ့');
  add(mmDay(8, 15), 'တန်ဆောင်မုန်းလပြည့်နေ့');
  add(mmDay(8, 25), 'အမျိုးသားနေ့');
  add(w2j(gy, 12, 25), 'ခရစ်စမတ်နေ့');
  out.sort((a, b) => a.jd - b.jd);
  return out.filter((h, i) => i === 0 || h.jd !== out[i - 1].jd || h.name !== out[i - 1].name);
}
function sabbathsInYear(gy) {
  const out = [];
  for (let jd = w2j(gy, 1, 1); jd <= w2j(gy, 12, 31); jd++) {
    const m = j2m(jd);
    if (m.sabbath) out.push({ jd, m });
  }
  return out;
}
function isLent(jd) { // ဝါတွင်း: Waso full moon .. Thadingyut full moon
  const m = j2m(jd);
  return jd >= m2j(m.my, 4, 15) && jd <= m2j(m.my, 7, 15);
}

/* ================= UI ================= */
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* stars */
  (function makeStars() {
    const box = $('stars'); let html = '';
    for (let i = 0; i < 26; i++) {
      const s = 2 + Math.random() * 3;
      html += '<span class="star" style="left:' + (Math.random() * 100) + '%;top:' + (Math.random() * 70) +
        '%;width:' + s + 'px;height:' + s + 'px;animation-delay:' + (Math.random() * 3) +
        's;animation-duration:' + (2.4 + Math.random() * 2.4) + 's"></span>';
    }
    box.innerHTML = html;
  })();

  /* tab bar */
  const tabs = [...document.querySelectorAll('.tab')];
  function moveIndicator(tab) {
    const ind = $('tabIndicator'), bar = $('tabbar');
    ind.style.left = (tab.offsetLeft + tab.offsetWidth / 2 - 16) + 'px';
    ind.style.width = '32px';
  }
  function showScreen(name) {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.screen === name));
    document.querySelectorAll('.screen').forEach(s =>
      s.classList.toggle('active', s.id === 'screen-' + name));
    moveIndicator(tabs.find(t => t.dataset.screen === name));
  }
  tabs.forEach(t => t.addEventListener('click', () => showScreen(t.dataset.screen)));
  window.addEventListener('resize', () => moveIndicator(document.querySelector('.tab.active')));

  function isWeekendJd(jd) { const wd = j2w(jd).wd; return wd === 0 || wd === 6; }
  function badgesHtml(m, jd) {
    const a = astro(m); const out = [];
    if (jd !== undefined && isWeekendJd(jd)) out.push('အပတ်စဉ် ရုံးပိတ်ရက်');
    if (m.sabbath) out.push('ဥပုသ်နေ့');
    if (a.yatyaza) out.push('ရက်ရာဇာ');
    if (a.pyathada === 1) out.push('ပြဿဒါး');
    if (a.pyathada === 2) out.push('မွန်းလွဲပြဿဒါး');
    return out.map(b => '<span class="badge">' + b + '</span>').join('');
  }
  function metaText(m, jd) {
    const a = astro(m); const w = j2w(jd);
    return 'သာသနာနှစ် ' + myNum(m.my + 1182) + ' · နေ့နံ ' + NAYNAN[w.wd] +
      ' · မဟာဘုတ် ' + MAHABOTE[a.mahabote] + ' · ' + NAKHAT[a.nakhat] + ' နက္ခတ်' +
      ' · နဂါးခေါင်း ' + NAGA_DIR[a.nagahle] + 'အရပ်သို့ လှည့်သည်';
  }
  function countdownText(jd) {
    const diff = jd - todayJd();
    if (diff === 0) return 'ယနေ့';
    if (diff === 1) return 'မနက်ဖြန်';
    return 'နောက် ' + myNum(diff) + ' ရက်';
  }

  /* ---------- today ---------- */
  function renderToday() {
    const jd = todayJd(), m = j2m(jd), w = j2w(jd);
    $('todayMy').textContent = myDateText(m) + ' · ' + WD_MY[w.wd] + 'နေ့';
    $('todayEn').textContent = enDate(jd);
    $('todayMeta').textContent = metaText(m, jd);
    $('todayBadges').innerHTML = badgesHtml(m, jd);
    // moon disc shadow: fraction through the month
    const frac = (m.md - 1) / m.mlen;              // 0 new .. ~0.5 full .. 1 new
    const sh = $('moonShadow');
    const illum = frac <= 0.5 ? frac * 2 : (1 - frac) * 2; // 0..1..0
    sh.style.width = ((1 - illum) * 100) + '%';
    sh.style.left = frac <= 0.5 ? '0' : 'auto';
    sh.style.right = frac <= 0.5 ? 'auto' : '0';
    // next festival
    let best = null;
    for (const f of FESTIVALS) {
      const fjd = nextFestivalJd(f, jd);
      if (fjd !== null && (best === null || fjd < best.jd)) best = { f, jd: fjd };
    }
    const bw = j2w(best.jd);
    $('nextFestival').innerHTML =
      '<div class="next-date"><b>' + bw.d + '</b><span>' + EN_MONTHS_S[bw.m - 1] + ' ' + bw.y + '</span></div>' +
      '<div class="next-body"><div class="next-name">' + esc(best.f.name) + '</div>' +
      '<div class="next-sub"><span class="countdown">' + countdownText(best.jd) + '</span> · ' +
      esc(myDateText(j2m(best.jd))) + '</div></div>';
    // next sabbath
    let sjd = jd; while (!j2m(sjd).sabbath) sjd++;
    const sw = j2w(sjd);
    $('nextSabbath').innerHTML =
      '<div class="next-date"><b>' + sw.d + '</b><span>' + EN_MONTHS_S[sw.m - 1] + ' ' + sw.y + '</span></div>' +
      '<div class="next-body"><div class="next-name">နောက်ဥပုသ်နေ့</div>' +
      '<div class="next-sub"><span class="countdown">' + countdownText(sjd) + '</span> · ' +
      esc(myDateText(j2m(sjd))) + ' · ' + enDate(sjd) + '</div></div>';
  }

  /* ---------- calendar ---------- */
  const now = new Date();
  let calY = now.getFullYear(), calM = now.getMonth() + 1, selJd = todayJd();
  const monthSel = $('calMonth'), yearSel = $('calYear');
  EN_MONTHS.forEach((n, i) => monthSel.add(new Option(n, i + 1)));
  for (let y = 1000; y <= 2100; y++) yearSel.add(new Option(y, y));
  $('calWeekdays').innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    .map((d, i) => '<div' + (i === 0 || i === 6 ? ' class="weekend"' : '') + '>' + d + '</div>').join('');

  let festJdCache = {}, holJdCache = {};
  function festJdsInYear(gy) {
    if (!festJdCache[gy]) {
      festJdCache[gy] = {};
      for (const f of FESTIVALS) {
        const jd = festivalJdInYear(f, gy);
        (festJdCache[gy][jd] = festJdCache[gy][jd] || []).push(f);
      }
    }
    return festJdCache[gy];
  }
  function holJdsInYear(gy) {
    if (!holJdCache[gy]) {
      holJdCache[gy] = {};
      for (const h of holidaysInYear(gy)) (holJdCache[gy][h.jd] = holJdCache[gy][h.jd] || []).push(h.name);
    }
    return holJdCache[gy];
  }
  function renderCalendar() {
    monthSel.value = calM; yearSel.value = calY;
    const first = w2j(calY, calM, 1);
    const daysInMonth = new Date(Date.UTC(calY, calM, 0)).getUTCDate();
    const startWd = j2w(first).wd;
    const fests = festJdsInYear(calY), hols = holJdsInYear(calY);
    const myFirst = j2m(first), myLast = j2m(first + daysInMonth - 1);
    $('calMyMonth').textContent = MM_MONTHS[myFirst.mm] + 'လ' +
      (myLast.mm !== myFirst.mm ? ' – ' + MM_MONTHS[myLast.mm] + 'လ' : '') +
      ' · ' + myNum(myLast.my) + ' ခုနှစ်';
    let html = '';
    for (let i = 0; i < startWd; i++) html += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const jd = first + d - 1, m = j2m(jd), w = j2w(jd);
      const label = m.mp === 1 ? 'လပြည့်' : m.mp === 3 ? 'လကွယ်' :
        (m.mp === 0 ? 'ဆန်း ' : 'ဆုတ် ') + myNum(m.fd);
      let dots = '';
      if (fests[jd]) dots += '<i class="dot dot-fest"></i>';
      if (hols[jd]) dots += '<i class="dot dot-hol"></i>';
      if (m.sabbath) dots += '<i class="dot dot-sab"></i>';
      html += '<div class="day' + (w.wd === 0 || w.wd === 6 ? ' weekend' : '') + (jd === todayJd() ? ' today' : '') +
        (jd === selJd ? ' selected' : '') + '" data-jd="' + jd + '">' +
        '<span class="dnum">' + d + '</span>' +
        '<span class="dmy' + (m.mp === 1 ? ' full' : '') + '">' + label + '</span>' +
        '<span class="day-dots">' + dots + '</span></div>';
    }
    $('calGrid').innerHTML = html;
    document.querySelectorAll('#calGrid .day').forEach(el =>
      el.addEventListener('click', () => { selJd = +el.dataset.jd; renderCalendar(); }));
    renderCalDetail();
  }
  function renderCalDetail() {
    const m = j2m(selJd), w = j2w(selJd);
    const fests = festJdsInYear(w.y)[selJd] || [];
    const hols = holJdsInYear(w.y)[selJd] || [];
    let items = fests.map(f => '<li><b>' + esc(f.name) + '</b> — ' + enDateShort(selJd) + '</li>').join('') +
      hols.map(h => '<li>' + esc(h) + ' (ရုံးပိတ်ရက်)</li>').join('');
    $('calDetail').innerHTML =
      '<div class="cd-my">' + esc(myDateText(m)) + ' · ' + WD_MY[w.wd] + 'နေ့</div>' +
      '<div class="cd-en">' + enDate(selJd) + '</div>' +
      '<div class="cd-meta">' + esc(metaText(m, selJd)) + '</div>' +
      '<div class="badges">' + badgesHtml(m, selJd) + '</div>' +
      (items ? '<ul>' + items + '</ul>' : '');
  }
  function calShift(delta) {
    calM += delta;
    if (calM < 1) { calM = 12; calY--; }
    if (calM > 12) { calM = 1; calY++; }
    const dim = new Date(Date.UTC(calY, calM, 0)).getUTCDate();
    selJd = w2j(calY, calM, Math.min(j2w(selJd).d, dim));
    renderCalendar();
  }
  $('calPrev').addEventListener('click', () => calShift(-1));
  $('calNext').addEventListener('click', () => calShift(1));
  monthSel.addEventListener('change', () => { calM = +monthSel.value; calShift(0); });
  yearSel.addEventListener('change', () => { calY = +yearSel.value; calShift(0); });
  $('calToday').addEventListener('click', () => {
    const n = new Date(); calY = n.getFullYear(); calM = n.getMonth() + 1; selJd = todayJd();
    renderCalendar();
  });

  /* ---------- festivals ---------- */
  let festCat = 'all';
  const chipDefs = [['all', 'အားလုံး'], ['buddhist', CATS.buddhist], ['ethnic', CATS.ethnic], ['other', CATS.other], ['national', CATS.national]];
  $('festChips').innerHTML = chipDefs.map(([k, label]) =>
    '<button class="chip' + (k === 'all' ? ' active' : '') + '" data-cat="' + k + '">' + label + '</button>').join('');
  document.querySelectorAll('#festChips .chip').forEach(c => c.addEventListener('click', () => {
    festCat = c.dataset.cat;
    document.querySelectorAll('#festChips .chip').forEach(x => x.classList.toggle('active', x === c));
    renderFestivals();
  }));
  $('festSearch').addEventListener('input', renderFestivals);
  function renderFestivals() {
    const q = $('festSearch').value.trim();
    const jd0 = todayJd();
    const rows = FESTIVALS
      .filter(f => festCat === 'all' || f.cat === festCat)
      .filter(f => !q || f.name.includes(q) || f.desc.includes(q))
      .map(f => ({ f, jd: nextFestivalJd(f, jd0) }))
      .sort((a, b) => a.jd - b.jd);
    $('festList').innerHTML = rows.length ? rows.map(({ f, jd }) => {
      const w = j2w(jd);
      return '<article class="fest-card">' +
        '<div class="fest-date"><b>' + w.d + '</b><span>' + EN_MONTHS_S[w.m - 1] + '</span><span>' + w.y + '</span></div>' +
        '<div class="fest-body"><div class="fest-name">' + esc(f.name) +
        '<span class="cat-tag cat-' + f.cat + '">' + CATS[f.cat] + '</span></div>' +
        '<div class="fest-when"><span class="countdown">' + countdownText(jd) + '</span> · ' + WD_MY[w.wd] + 'နေ့ · ' +
        esc(myDateText(j2m(jd))) + '<br>' + esc(f.ruleText) + '</div>' +
        '<div class="fest-desc">' + esc(f.desc) + '</div></div></article>';
    }).join('') : '<div class="empty">ပွဲတော် မတွေ့ပါ</div>';
    $('festList').scrollTop = 0;
  }

  /* ---------- holidays ---------- */
  let holY = now.getFullYear();
  function renderHolidays() {
    $('holTitle').textContent = holY + ' ရုံးပိတ်ရက်များ';
    let weekendDays = 0;
    for (let jd = w2j(holY, 1, 1); jd < w2j(holY + 1, 1, 1); jd++) if (isWeekendJd(jd)) weekendDays++;
    const summary = '<div class="weekend-summary">' +
      '<div class="row-name">အပတ်စဉ် ရုံးပိတ်ရက် — စနေ / တနင်္ဂနွေ</div>' +
      '<div class="row-sub">' + holY + ' ခုနှစ်တွင် စုစုပေါင်း ' + myNum(weekendDays) + ' ရက်</div></div>';
    $('holList').innerHTML = summary + holidaysInYear(holY).map(h => {
      const w = j2w(h.jd);
      return '<div class="row' + (h.jd === todayJd() ? ' next-row' : '') + '">' +
        '<div class="row-date"><b>' + w.d + ' ' + EN_MONTHS_S[w.m - 1] + '</b><span' +
        (w.wd === 0 || w.wd === 6 ? ' class="weekend-wd"' : '') + '>' + EN_WD[w.wd] + '</span></div>' +
        '<div class="row-body"><div class="row-name">' + esc(h.name) + '</div>' +
        '<div class="row-sub">' + esc(myDateText(j2m(h.jd))) + '</div></div></div>';
    }).join('');
    $('holList').scrollTop = 0;
  }
  $('holPrev').addEventListener('click', () => { holY--; renderHolidays(); });
  $('holNext').addEventListener('click', () => { holY++; renderHolidays(); });

  /* ---------- sabbath ---------- */
  let sabY = now.getFullYear(), sabFilter = 'all';
  const sabChipDefs = [['all', 'အားလုံး'], ['fullnew', 'လပြည့် · လကွယ်'], ['lent', 'ဝါတွင်း']];
  $('sabChips').innerHTML = sabChipDefs.map(([k, label]) =>
    '<button class="chip' + (k === 'all' ? ' active' : '') + '" data-f="' + k + '">' + label + '</button>').join('');
  document.querySelectorAll('#sabChips .chip').forEach(c => c.addEventListener('click', () => {
    sabFilter = c.dataset.f;
    document.querySelectorAll('#sabChips .chip').forEach(x => x.classList.toggle('active', x === c));
    renderSabbath();
  }));
  function renderSabbath() {
    const jd0 = todayJd();
    let sjd = jd0; while (!j2m(sjd).sabbath) sjd++;
    const sw = j2w(sjd);
    $('sabNext').innerHTML =
      '<div class="next-date"><b>' + sw.d + '</b><span>' + EN_MONTHS_S[sw.m - 1] + ' ' + sw.y + '</span></div>' +
      '<div class="next-body"><div class="next-name">နောက်ဥပုသ်နေ့</div>' +
      '<div class="next-sub"><span class="countdown">' + countdownText(sjd) + '</span> · ' +
      esc(myDateText(j2m(sjd))) + ' · ' + enDate(sjd) + '</div></div>';
    let list = sabbathsInYear(sabY);
    if (sabFilter === 'fullnew') list = list.filter(s => s.m.mp === 1 || s.m.mp === 3);
    if (sabFilter === 'lent') list = list.filter(s => isLent(s.jd));
    $('sabTitle').textContent = sabY + ' ဥပုသ်နေ့များ (' + myNum(list.length) + ' ရက်)';
    let html = '', lastMonth = -1;
    for (const s of list) {
      const w = j2w(s.jd);
      if (w.m !== lastMonth) { html += '<div class="month-head">' + EN_MONTHS[w.m - 1] + ' ' + sabY + '</div>'; lastMonth = w.m; }
      html += '<div class="row' + (s.jd === sjd ? ' next-row' : '') + '" data-jd="' + s.jd + '">' +
        '<div class="row-date"><b>' + w.d + ' ' + EN_MONTHS_S[w.m - 1] + '</b><span>' + EN_WD[w.wd] + '</span></div>' +
        '<div class="row-body"><div class="row-name">' + esc(MM_MONTHS[s.m.mm]) + ' ' + phaseText(s.m) + '</div>' +
        '<div class="row-sub">' + esc(myDateText(s.m)) + (isLent(s.jd) ? ' · ဝါတွင်း' : '') + '</div></div></div>';
    }
    $('sabList').innerHTML = html || '<div class="empty">ဥပုသ်နေ့ မရှိပါ</div>';
    document.querySelectorAll('#sabList .row').forEach(el => el.addEventListener('click', () => {
      selJd = +el.dataset.jd; const w = j2w(selJd); calY = w.y; calM = w.m;
      renderCalendar(); showScreen('calendar');
    }));
    const nextRow = document.querySelector('#sabList .next-row');
    if (nextRow && sabY === now.getFullYear()) nextRow.scrollIntoView({ block: 'center' });
    else $('sabList').scrollTop = 0;
  }
  $('sabPrev').addEventListener('click', () => { sabY--; renderSabbath(); });
  $('sabNextYear').addEventListener('click', () => { sabY++; renderSabbath(); });

  /* ---------- converter ---------- */
  const convDate = $('convDate');
  convDate.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  function renderConvFromEn() {
    if (!convDate.value) return;
    const [y, m, d] = convDate.value.split('-').map(Number);
    const jd = w2j(y, m, d), mm = j2m(jd), w = j2w(jd);
    $('convResultMy').innerHTML =
      '<div class="big">' + esc(myDateText(mm)) + ' · ' + WD_MY[w.wd] + 'နေ့</div>' +
      '<div class="sub">' + esc(metaText(mm, jd)) + '</div>' +
      '<div class="badges" style="justify-content:flex-start;margin-top:6px">' + badgesHtml(mm, jd) + '</div>';
  }
  convDate.addEventListener('change', renderConvFromEn);

  const myYearIn = $('convMyYear'), myMonthSel = $('convMyMonth'), myDaySel = $('convMyDay');
  const todayMy = j2m(todayJd());
  myYearIn.value = myNum(todayMy.my);
  function fillMyMonths() {
    const my = parseMyNum(myYearIn.value) || todayMy.my;
    const cur = myMonthSel.value;
    myMonthSel.innerHTML = monthSeq(my).map(s =>
      '<option value="' + s.id + '">' + MM_MONTHS[s.id] + (s.id === 4 && calMy(my).myt > 0 ? ' (ဒုတိယ)' : '') + '</option>').join('');
    if ([...myMonthSel.options].some(o => o.value === cur)) myMonthSel.value = cur;
    fillMyDays();
  }
  function fillMyDays() {
    const my = parseMyNum(myYearIn.value) || todayMy.my;
    const mm = +myMonthSel.value, len = monthLength(my, mm);
    const cur = myDaySel.value;
    let html = '';
    for (let d = 1; d <= len; d++) {
      const label = d === 15 ? 'လပြည့်' : d === len ? 'လကွယ်' :
        (d < 15 ? 'လဆန်း ' + myNum(d) : 'လဆုတ် ' + myNum(d - 15));
      html += '<option value="' + d + '">' + label + '</option>';
    }
    myDaySel.innerHTML = html;
    if (+cur >= 1 && +cur <= len) myDaySel.value = cur;
    renderConvFromMy();
  }
  function parseMyNum(s) {
    const t = String(s).split('').map(c => {
      const i = MY_DIGITS.indexOf(c); return i >= 0 ? String(i) : c;
    }).join('');
    const n = parseInt(t, 10);
    return isNaN(n) ? null : n;
  }
  function renderConvFromMy() {
    const my = parseMyNum(myYearIn.value);
    if (!my) { $('convResultEn').innerHTML = '<div class="sub">မြန်မာနှစ် ထည့်ပါ</div>'; return; }
    const mm = +myMonthSel.value, md = +myDaySel.value;
    const jd = m2j(my, mm, md), m = j2m(jd), w = j2w(jd);
    $('convResultEn').innerHTML =
      '<div class="big">' + enDate(jd) + '</div>' +
      '<div class="sub">' + esc(myDateText(m)) + ' · ' + WD_MY[w.wd] + 'နေ့ · ' + esc(metaText(m, jd)) + '</div>' +
      '<div class="badges" style="justify-content:flex-start;margin-top:6px">' + badgesHtml(m, jd) + '</div>';
  }
  myYearIn.addEventListener('input', fillMyMonths);
  myMonthSel.addEventListener('change', fillMyDays);
  myDaySel.addEventListener('change', renderConvFromMy);

  /* hide tab bar while typing (phone keyboard) */
  document.addEventListener('focusin', e => {
    if (e.target.matches('input[type="text"],input[type="search"]')) document.body.classList.add('kb-open');
  });
  document.addEventListener('focusout', () => document.body.classList.remove('kb-open'));

  renderToday();
  renderCalendar();
  renderFestivals();
  renderHolidays();
  renderSabbath();
  renderConvFromEn();
  fillMyMonths();
  myMonthSel.value = todayMy.mm; fillMyDays();
  myDaySel.value = todayMy.md; renderConvFromMy();
  requestAnimationFrame(() => moveIndicator(document.querySelector('.tab.active')));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SY, LM, MO, calWatat, calMy, monthSeq, monthLength, w2j, j2w, j2m, m2j, thingyan, astro, FESTIVALS, festivalJdInYear, nextFestivalJd, holidaysInYear, sabbathsInYear, isLent, myDateText };
}
