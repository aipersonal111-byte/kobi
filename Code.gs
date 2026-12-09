/**
 * Poise – Bulut veritabanı (Google Apps Script + Google Sheets)
 * ---------------------------------------------------------------
 * KURULUM (özet):
 *  1) Yeni bir Google E-Tablo açın → Uzantılar → Apps Script.
 *  2) Bu dosyanın tamamını yapıştırın, aşağıdaki ANAHTAR değerini kendinize göre değiştirin.
 *  3) Üstteki fonksiyon listesinden  kurulum  seçip ▶ Çalıştırın (izin isteyecek, onaylayın).
 *  4) Dağıt → Yeni dağıtım → Tür: Web uygulaması
 *       Şu kullanıcı olarak çalıştır: Ben      |  Erişimi olanlar: Herkes
 *  5) Çıkan "Web uygulaması URL'si"ni (…/exec) ve ANAHTAR'ı Poise'a yapıştırın.
 *  Kodu sonradan değiştirirseniz: Dağıt → Dağıtımları yönet → kalem → Sürüm: Yeni sürüm.
 */

// Tarayıcıdaki Poise ile burada AYNI olmalı. Tahmin edilmesi zor, uzun bir metin yapın.
var ANAHTAR = 'BURAYA-UZUN-BIR-PAROLA-YAZIN';

var PARCA = 40000;      // bir hücreye en fazla bu kadar karakter yazılır (Sheets sınırı 50.000)
var PARCA_SAYISI = 8;   // veri, veri_2 … veri_8  (kayıt başına ~320 KB)

/**
 * TABLO YAPISI. Her sekmenin ilk 4 sütunu ortaktır:
 *   ID | Rev | Guncelleme | Kullanici
 * Sonra okunabilir alanlar (sadece göz atmak içindir), en sonda  veri, veri_2…  sütunları gelir.
 * Kaydın gerçek (eksiksiz) hali "veri" sütunundaki JSON'dur; okunabilir sütunlar bu JSON'dan otomatik doldurulur.
 * Sekmeleri ve başlıkları kurulum() kendisi açar; elle açmanız gerekmez.
 */
var SEMA = {
  hesaplar:      { id: 'kod', cols: ['kod', 'ad', 'grup'] },
  cariGruplari:  { id: 'id',  cols: ['ad', 'yon', 'alacakAna', 'borcAna'] },
  tekrarlar:     { id: 'id',  cols: ['ad', 'yon', 'cariId', 'kalemId', 'tutar', 'kdv', 'kdvDahil', 'gun', 'baslangic', 'bitis', 'aktif', 'uretilen'] },
  cariler:       { id: 'id',  cols: ['no', 'ad', 'tur', 'grupId', 'vkn', 'vd', 'tel', 'email', 'adres', 'vadeGun', 'h120', 'h320'] },
  kasalar:       { id: 'id',  cols: ['ad', 'tur', 'hesapKod', 'iban', 'komisyon'] },
  kalemler:      { id: 'id',  cols: ['tur', 'ad', 'hesapKod', 'kdv', 'demirbas', 'omur'] },
  fisler:        { id: 'id',  cols: ['no', 'tarih', 'aciklama', 'kaynak', 'satirlar'] },
  faturalar:     { id: 'id',  cols: ['no', 'tur', 'tarih', 'vade', 'cariId', 'matrah', 'kdv', 'toplam', 'kdvDahil', 'aciklama', 'kesinti', 'kesintiTur', 'kesintiId', 'tekrarId', 'donem', 'satirlar'] },
  hareketler:    { id: 'id',  cols: ['no', 'tur', 'tarih', 'kalemId', 'kasaId', 'matrah', 'kdvOran', 'kdv', 'tutar', 'aciklama', 'cariId', 'dagitim', 'posId', 'bankaId', 'komisyon', 'bordroId', 'personelId'] },
  cekler:        { id: 'id',  cols: ['no', 'yon', 'tip', 'banka', 'sube', 'cariId', 'tarih', 'vade', 'tutar', 'durum', 'aciklama', 'dagitim', 'gecmis'] },
  teklifler:     { id: 'id',  cols: ['no', 'tur', 'tarih', 'gecerlilik', 'cariId', 'cariAd', 'kdvDahil', 'durum', 'matrah', 'kdv', 'toplam', 'not', 'satirlar'] },
  personel:      { id: 'id',  cols: ['ad', 'tc', 'gorev', 'baslangic', 'brut', 'gv', 'aktif', 'hesap'] },
  bordrolar:     { id: 'id',  cols: ['donem', 'tarih', 'satirlar'] },
  netTahakkuklar:{ id: 'id',  cols: [] },
  kullanicilar:  { id: 'id',  cols: ['ad', 'adSoyad', 'rol', 'aktif', 'sonGiris'] },
  demirbaslar:   { id: 'id',  cols: [] },
  log:           { id: 'id',  cols: ['t', 'k', 'o', 'a'] },
  // Tekil ayarlar (firma, ayar, sema, appVer, girisAktif, kurtarma…): her anahtar bir satır
  _ayar:         { id: 'anahtar', cols: [] }
};
var ORTAK = ['ID', 'Rev', 'Guncelleme', 'Kullanici'];

/* ------------------------------------------------------------------ yardımcılar */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function basliklar_(ad) {
  var h = ORTAK.concat(SEMA[ad].cols), i;
  h.push('veri');
  for (i = 2; i <= PARCA_SAYISI; i++) h.push('veri_' + i);
  return h;
}

function sayfa_(ad) {
  if (!SEMA[ad]) throw new Error('Bilinmeyen sekme: ' + ad);
  var sh = ss_().getSheetByName(ad);
  if (!sh) { sh = ss_().insertSheet(ad); }
  var h = basliklar_(ad);
  var ilk = sh.getRange(1, 1, 1, h.length).getValues()[0];
  if (String(ilk[0]) !== 'ID' || String(ilk[h.length - 1]) !== h[h.length - 1]) {
    sh.getRange(1, 1, 1, h.length).setValues([h]);
    sh.setFrozenRows(1);
    try {
      sh.getRange(1, 1, 1, h.length).setFontWeight('bold');
      sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@');                       // ID metin kalsın
      sh.getRange(1, h.length - PARCA_SAYISI + 1, sh.getMaxRows(), PARCA_SAYISI).setNumberFormat('@'); // JSON metin kalsın
    } catch (e) {}
  }
  return sh;
}

function metaSayfa_() {
  var sh = ss_().getSheetByName('_Meta');
  if (!sh) {
    sh = ss_().insertSheet('_Meta');
    sh.getRange(1, 1, 2, 2).setValues([['anahtar', 'deger'], ['rev', 0]]);
  }
  return sh;
}
function revOku_() { return Number(metaSayfa_().getRange(2, 2).getValues()[0][0]) || 0; }
function revYaz_(n) { metaSayfa_().getRange(2, 2).setValue(n); }

function duzMetin_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string') {
    if (v.length > 300) v = v.slice(0, 300) + '…';
    if (/^[=+\-@]/.test(v)) v = "'" + v;    // formül olarak yorumlanmasın
  }
  return v;
}

function satirYap_(ad, id, rev, kul, rec) {
  var s = SEMA[ad], json = JSON.stringify(rec), row = [String(id), rev, new Date().toISOString(), kul || ''], i;
  for (i = 0; i < s.cols.length; i++) row.push(duzMetin_(rec[s.cols[i]]));
  var n = Math.ceil(json.length / PARCA) || 1;
  if (n > PARCA_SAYISI) throw new Error('Kayıt çok büyük (' + ad + '/' + id + '). Logo gibi büyük görselleri küçültün.');
  for (i = 0; i < PARCA_SAYISI; i++) row.push(i < n ? json.substr(i * PARCA, PARCA) : '');
  return row;
}

function okuSekme_(ad) {            // -> [{id, r, v, satir}]
  var sh = sayfa_(ad), son = sh.getLastRow(), h = basliklar_(ad), out = [];
  if (son < 2) return out;
  var vals = sh.getRange(2, 1, son - 1, h.length).getValues(), vi = h.length - PARCA_SAYISI;
  for (var r = 0; r < vals.length; r++) {
    var id = vals[r][0];
    if (id === '' || id === null) continue;
    var js = '';
    for (var c = 0; c < PARCA_SAYISI; c++) js += (vals[r][vi + c] || '');
    var v = null;
    try { v = JSON.parse(js); } catch (e) { continue; }
    out.push({ id: String(id), r: Number(vals[r][1]) || 0, v: v, satir: r + 2 });
  }
  return out;
}

function cevap_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function yetki_(anahtar) { return String(anahtar || '') === ANAHTAR && ANAHTAR !== 'BURAYA-UZUN-BIR-PAROLA-YAZIN'; }

/* ------------------------------------------------------------------ kurulum */
/** Bir kez elle çalıştırın: tüm sekmeleri ve başlıkları açar. Tekrar çalıştırmak zararsızdır. */
function kurulum() {
  Object.keys(SEMA).forEach(function (ad) { sayfa_(ad); });
  metaSayfa_();
  var ilk = ss_().getSheetByName('Sheet1') || ss_().getSheetByName('Sayfa1');
  if (ilk && ilk.getLastRow() === 0 && ss_().getSheets().length > 1) { try { ss_().deleteSheet(ilk); } catch (e) {} }
  return 'Tamam: ' + Object.keys(SEMA).length + ' sekme hazır.';
}

/* ------------------------------------------------------------------ doGet: okuma */
/**
 *  ?key=ANAHTAR&action=ping   → {ok, rev}
 *  ?key=ANAHTAR&action=rev    → {ok, rev}                    (ucuz değişiklik kontrolü)
 *  ?key=ANAHTAR&action=get    → {ok, rev, data:{sekme:[{id,r,v}]}}  (tüm kayıtlar)
 */
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (!yetki_(p.key)) return cevap_({ ok: false, err: 'yetki' });
    var act = p.action || 'get';
    if (act === 'ping' || act === 'rev') return cevap_({ ok: true, rev: revOku_() });
    if (act === 'get') {
      var data = {}, rev = revOku_();
      Object.keys(SEMA).forEach(function (ad) {
        data[ad] = okuSekme_(ad).map(function (x) { return { id: x.id, r: x.r, v: x.v }; });
      });
      return cevap_({ ok: true, rev: rev, data: data });
    }
    return cevap_({ ok: false, err: 'bilinmeyen action' });
  } catch (err) { return cevap_({ ok: false, err: String(err && err.message || err) }); }
}

/* ------------------------------------------------------------------ doPost: yazma */
/**
 * Gövde (JSON metni):
 *  { key, user, action:'add',    sheet, id, rec }
 *  { key, user, action:'update', sheet, id, rec, baseRev? }
 *  { key, user, action:'delete', sheet, id, baseRev? }
 *  { key, user, action:'batch',  ops:[{op:'add'|'update'|'delete', sheet, id, rec, baseRev}] }  ← hepsi ya da hiçbiri
 *  { key, user, action:'import', data:{sekme:[{id, v}]} }   ← tüm veriyi değiştirir (ilk aktarım / yedekten dönüş)
 * baseRev verilirse ve satırın güncel Rev'i farklıysa işlem YAPILMAZ ve {ok:false, err:'conflict'} döner.
 * Tüm yazmalar LockService ile sıraya girer; iki kullanıcı aynı anda yazsa bile satırlar karışmaz.
 */
function doPost(e) {
  var kilit = LockService.getScriptLock();
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!yetki_(b.key)) return cevap_({ ok: false, err: 'yetki' });
    if (!kilit.tryLock(30000)) return cevap_({ ok: false, err: 'mesgul' });
    var ops;
    if (b.action === 'import') return cevap_(iceAktar_(b));
    if (b.action === 'batch') ops = b.ops || [];
    else if (b.action === 'add' || b.action === 'update' || b.action === 'delete')
      ops = [{ op: b.action, sheet: b.sheet, id: b.id, rec: b.rec, baseRev: b.baseRev }];
    else return cevap_({ ok: false, err: 'bilinmeyen action' });
    return cevap_(uygula_(ops, b.user));
  } catch (err) {
    return cevap_({ ok: false, err: String(err && err.message || err) });
  } finally {
    try { kilit.releaseLock(); } catch (x) {}
  }
}

function uygula_(ops, kul) {
  var onceki = revOku_(), yeni = onceki + 1, cache = {}, catisma = [], i, op;
  function sek(ad) {
    if (!cache[ad]) {
      var liste = okuSekme_(ad), harita = {};
      liste.forEach(function (x) { harita[x.id] = x; });
      cache[ad] = { harita: harita, sh: sayfa_(ad) };
    }
    return cache[ad];
  }
  // 1) doğrulama – hiçbir şey yazmadan önce
  for (i = 0; i < ops.length; i++) {
    op = ops[i];
    if (!SEMA[op.sheet]) throw new Error('Bilinmeyen sekme: ' + op.sheet);
    var mev = sek(op.sheet).harita[String(op.id)];
    if (op.op === 'add') { if (mev) catisma.push({ i: i, sheet: op.sheet, id: op.id, neden: 'var', rev: mev.r }); }
    else if (op.op === 'update') {
      if (!mev) catisma.push({ i: i, sheet: op.sheet, id: op.id, neden: 'yok' });
      else if (op.baseRev !== undefined && op.baseRev !== null && Number(op.baseRev) !== mev.r)
        catisma.push({ i: i, sheet: op.sheet, id: op.id, neden: 'degisti', rev: mev.r });
    } else if (op.op === 'delete') {
      if (mev && op.baseRev !== undefined && op.baseRev !== null && Number(op.baseRev) !== mev.r)
        catisma.push({ i: i, sheet: op.sheet, id: op.id, neden: 'degisti', rev: mev.r });
    } else throw new Error('Bilinmeyen op: ' + op.op);
  }
  if (catisma.length) return { ok: false, err: 'conflict', conflicts: catisma, rev: onceki };

  // 2) yazma: önce güncelle, sonra ekle (sekme başına toplu), en son sil (alttan yukarı)
  var sonuc = [], ekle = {}, sil = {};
  for (i = 0; i < ops.length; i++) {
    op = ops[i]; var c = sek(op.sheet), id = String(op.id);
    if (op.op === 'update') {
      var m = c.harita[id], row = satirYap_(op.sheet, id, m.r + 1, kul, op.rec);
      c.sh.getRange(m.satir, 1, 1, row.length).setValues([row]);
      sonuc.push({ sheet: op.sheet, id: id, rev: m.r + 1 });
    } else if (op.op === 'add') {
      (ekle[op.sheet] = ekle[op.sheet] || []).push(satirYap_(op.sheet, id, 1, kul, op.rec));
      sonuc.push({ sheet: op.sheet, id: id, rev: 1 });
    } else if (op.op === 'delete') {
      var d = c.harita[id];
      if (d) (sil[op.sheet] = sil[op.sheet] || []).push(d.satir);
      sonuc.push({ sheet: op.sheet, id: id, rev: 0 });
    }
  }
  Object.keys(ekle).forEach(function (ad) {
    var sh = cache[ad].sh, rows = ekle[ad], son = Math.max(sh.getLastRow(), 1);
    sh.getRange(son + 1, 1, rows.length, rows[0].length).setValues(rows);
  });
  Object.keys(sil).forEach(function (ad) {
    var sh = cache[ad].sh;
    sil[ad].sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
  });
  revYaz_(yeni);
  return { ok: true, prev: onceki, rev: yeni, results: sonuc };
}

function iceAktar_(b) {
  var onceki = revOku_(), yeni = onceki + 1, veri = b.data || {};
  Object.keys(SEMA).forEach(function (ad) {
    var sh = sayfa_(ad), son = sh.getLastRow(), liste = veri[ad] || [];
    if (son > 1) sh.getRange(2, 1, son - 1, sh.getLastColumn()).clearContent();
    if (liste.length) {
      var rows = liste.map(function (x) { return satirYap_(ad, x.id, 1, b.user, x.v); });
      sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    }
  });
  revYaz_(yeni);
  return { ok: true, prev: onceki, rev: yeni };
}

/* ------------------------------------------------------------------ otomatik yedek (JSON) */
/**
 * Her gece tüm veriyi Poise'ın "yedek dosyasından yükle" ile açabildiği bir .json dosyası olarak
 * Drive'da "Poise Yedekleri" klasörüne yazar; son 30 dosyayı tutar.
 * KURULUM: bir kez  yedekKur  fonksiyonunu ▶ Çalıştırın (Drive izni isteyecek, onaylayın).
 * Hemen denemek için  yedekAl  fonksiyonunu çalıştırın.
 */
var YEDEK_KLASOR = 'Poise Yedekleri';
var YEDEK_SAKLA = 30;

function durumJson_() {
  var d = {};
  Object.keys(SEMA).forEach(function (ad) {
    var l = okuSekme_(ad).map(function (x) { return x.v; });
    if (ad === '_ayar') l.forEach(function (x) { d[x.anahtar] = x.deger; });
    else d[ad] = l;
  });
  return JSON.stringify({ app: 'kobi-defter', ver: 'bulut', tarih: new Date().toISOString(), veri: d });
}

function yedekAl() {
  var it = DriveApp.getFoldersByName(YEDEK_KLASOR);
  var kl = it.hasNext() ? it.next() : DriveApp.createFolder(YEDEK_KLASOR);
  var ad = 'poise-yedek-' + Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyy-MM-dd') + '.json';
  var eski = kl.getFilesByName(ad);
  while (eski.hasNext()) eski.next().setTrashed(true);
  kl.createFile(ad, durumJson_(), 'application/json');
  var tum = [], f = kl.getFiles();
  while (f.hasNext()) { var x = f.next(); if (/^poise-yedek-.*\.json$/.test(x.getName())) tum.push(x); }
  tum.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  for (var i = YEDEK_SAKLA; i < tum.length; i++) tum[i].setTrashed(true);
  return ad;
}

function yedekKur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'yedekAl') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('yedekAl').timeBased().everyDays(1).atHour(3).create();
  return yedekAl();
}
