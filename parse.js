// Membaca daftar resi dari PDF "Laporan Data Scan Harian" (NUBUA Shipping Control).
// Masukan: array halaman, tiap halaman array {x, y, s}. Keluaran: {rows, total, tanggal}.
const KODE = /^(?=.*\d)[A-Z0-9][A-Z0-9-]{3,39}$/;
const JAM = /^\d{1,2}[.:]\d{2}$/;
const STATUS = /^(Belum keluar|Sudah dikirim|Batal.*)$/i;

function jadiBaris(items) {
  const rows = [];
  const urut = items.filter(i => i.s.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of urut) {
    const r = rows.find(r => Math.abs(r.y - it.y) <= 2);
    if (r) r.t.push(it); else rows.push({ y: it.y, t: [it] });
  }
  return rows.map(r => r.t.sort((a, b) => a.x - b.x).map(i => i.s.trim()));
}

export function bacaLaporan(pages) {
  const rows = [];
  let total = null, tanggal = "", toko = "";
  for (let p = 0; p < pages.length; p++) {
    let cur = null;
    for (const t of jadiBaris(pages[p])) {
      const gabung = t.join(' ');
      const m = gabung.match(/(\d+)\s+PAKET DISCAN/i);
      if (m && total === null) total = +m[1];
      const d = gabung.match(/(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu),\s+\d{1,2}\s+\w+\s+\d{4}/);
      if (d && !tanggal) tanggal = d[0];
      const tk = gabung.match(/^(.+?) · \d+ paket/);
      if (tk && !/PAKET DISCAN/i.test(gabung)) toko = tk[1].trim();

      if (/^\d+$/.test(t[0]) && t[1] && KODE.test(t[1].toUpperCase())) {
        cur = { no: +t[0], resi: t[1].toUpperCase(), pesanan: '', kurir: '', isi: '', jam: '', status: '', hal: p + 1, toko };
        const sisa = t.slice(2);
        cur.jam = sisa.find(s => JAM.test(s)) || '';
        cur.isi = sisa.find(s => / x\d+/.test(s)) || '';
        cur.kurir = sisa.filter(s => s !== cur.jam && s !== cur.isi && !STATUS.test(s)).join(' ');
        const st = sisa.find(s => STATUS.test(s));
        if (st) cur.status = st;
        rows.push(cur);
        continue;
      }
      if (!cur) continue;
      if (!cur.status && STATUS.test(t[0])) { cur.status = t[0]; continue; }
      if (!cur.pesanan && KODE.test(t[0].toUpperCase()) && /\d/.test(t[0])) {
        cur.pesanan = t[0].toUpperCase();
        for (const s of t.slice(1)) { if (/^\(|\)$| x\d/.test(s)) cur.isi += " " + s; else cur.kurir += (/^[a-z]/.test(s) ? "" : " ") + s; }
        continue;
      }
      if (/halaman \d+\/\d+/i.test(gabung) || /^No$/.test(t[0])) cur = null;
    }
  }
  for (const r of rows) r.batal = /^Batal/i.test(r.status);
  return { rows, total, tanggal };
}

export function bersihkan(kode) {
  return String(kode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// Nama ekspedisi seragam dari kolom kurir (cadangan: awalan resi).
const EKSP = [
  ['SPX', /\bSPX|SHOPEE ?XPRESS/i, /^SPXID/],
  ['J&T', /J ?& ?T|\bJNT\b|J&T CARGO/i, /^(JP|JX|JD|JO|JT)\d/],
  ['JNE', /\bJNE\b/i, /^(CM|TJ|JY|CG)\d/],
  ['SiCepat', /SICEPAT/i, /^00\d{10}$/],
  ['AnterAja', /ANTER ?AJA/i, /^(10|11)\d{12}$/],
  ['Ninja', /NINJA/i, /^NLIDA/],
  ['ID Express', /ID ?EXPRESS|IDEXPRESS/i, /^IDE/],
  ['GoSend/Grab', /GOSEND|GRAB|INSTANT|SAME ?DAY/i, null],
  ['Pos', /\bPOS\b/i, null],
  ['Lion', /LION/i, null],
];
export function ekspedisi(kurir, resi) {
  for (const [n, k] of EKSP) if (k.test(kurir || '')) return n;
  for (const [n, , r] of EKSP) if (r && r.test(String(resi || '').toUpperCase())) return n;
  return 'Lainnya';
}
