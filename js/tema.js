// ===================== TEMA WARNA SITUS =====================
// Mengatur warna seluruh website dari Panel Admin (bagian "Tema Warna").
//
// Cara kerja:
//  1. Pengaturan tema disimpan di tabel "pengaturan_situs" (kunci = 'tema') di Supabase.
//  2. File ini dipasang di <head> semua halaman. Begitu halaman dibuka, tema terakhir
//     yang tersimpan di browser (localStorage) langsung dipakai -> tidak ada "kedip" warna.
//  3. Setelah itu tema terbaru diambil dari Supabase; kalau berbeda, langsung diperbarui
//     (dan disimpan lagi di browser untuk kunjungan berikutnya).
//  4. Kalau Supabase belum siap / gagal diakses, situs tetap memakai tema bawaan (lime).

(function () {
  var CACHE_KEY = 'pagora_tema_v1';
  var STYLE_ID = 'tema-dinamis';
  var TABLE = 'pengaturan_situs';
  var KEY = 'tema';

  // ---------- Daftar tema siap pakai ----------
  // accent  = warna utama (tombol, judul kecil, garis, highlight)
  // accent2 = warna aksen kedua (dipakai sebagai --amber)
  // bg      = warna latar halaman
  // text    = warna teks utama
  var PRESETS = {
    lime:   { nama: 'Lime Olahraga (Bawaan)', accent: '#b7ff3b', accent2: '#ff8a3d', bg: '#14181a', text: '#f4f6f0' },
    biru:   { nama: 'Biru Laut',              accent: '#3ba7ff', accent2: '#ffd23b', bg: '#0f1720', text: '#eef5fb' },
    merah:  { nama: 'Merah Garuda',           accent: '#ff4d4d', accent2: '#ffc83b', bg: '#1a1213', text: '#faf1f0' },
    oranye: { nama: 'Oranye Semangat',        accent: '#ff8a3d', accent2: '#b7ff3b', bg: '#1a1511', text: '#faf3ec' },
    ungu:   { nama: 'Ungu Royal',             accent: '#b36bff', accent2: '#3bffb0', bg: '#16131f', text: '#f4f0fb' },
    teal:   { nama: 'Hijau Tosca',            accent: '#2ee6c5', accent2: '#ff6b9a', bg: '#101b1b', text: '#ecf8f6' },
    emas:   { nama: 'Emas Prestasi',          accent: '#ffc83b', accent2: '#ff6b3b', bg: '#17150f', text: '#faf6ea' },
    terang: { nama: 'Terang (Putih Bersih)',  accent: '#2f8f00', accent2: '#d9560b', bg: '#f4f6f0', text: '#14181a' }
  };
  var DEFAULT = { preset: 'lime', accent: PRESETS.lime.accent, accent2: PRESETS.lime.accent2, bg: PRESETS.lime.bg, text: PRESETS.lime.text };

  // ---------- Fungsi bantu warna ----------
  function isHex(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v); }
  function hexToRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function rgbToHex(c) {
    return '#' + c.map(function (n) {
      n = Math.max(0, Math.min(255, Math.round(n)));
      return (n < 16 ? '0' : '') + n.toString(16);
    }).join('');
  }
  // campur dua warna: t = 0 -> a, t = 1 -> b
  function mix(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
  }
  function luminance(h) {
    var c = hexToRgb(h).map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  // warna teks yang terbaca di atas warna latar tertentu (untuk tulisan di dalam tombol)
  function onColor(bg) { return luminance(bg) > 0.4 ? '#12160f' : '#ffffff'; }

  // Pastikan data tema valid; yang rusak diganti nilai bawaan.
  function normalize(t) {
    t = t || {};
    var base = PRESETS[t.preset] || null;
    function pick(k) { return isHex(t[k]) ? t[k].toLowerCase() : (base ? base[k] : DEFAULT[k]); }
    return {
      preset: base ? t.preset : (t.preset === 'custom' ? 'custom' : DEFAULT.preset),
      accent: pick('accent'), accent2: pick('accent2'), bg: pick('bg'), text: pick('text')
    };
  }

  // ---------- Bangun CSS variabel dari 4 warna dasar ----------
  function buildCss(t) {
    t = normalize(t);
    var dark = luminance(t.bg) < 0.4;
    var panel  = mix(t.bg, t.text, dark ? 0.06 : 0.05);
    var panel2 = mix(t.bg, t.text, dark ? 0.10 : 0.09);
    var muted  = mix(t.text, t.bg, 0.40);
    var dim    = dark ? mix(t.accent, '#000000', 0.22) : mix(t.accent, '#000000', 0.18);
    var v = {
      '--bg-dark': t.bg,
      '--bg-panel': panel,
      '--bg-panel-2': panel2,
      '--lime': t.accent,
      '--lime-dim': dim,
      '--amber': t.accent2,
      '--text': t.text,
      '--muted': muted,
      '--accent-rgb': hexToRgb(t.accent).join(','),
      '--bg-rgb': hexToRgb(t.bg).join(','),
      '--text-rgb': hexToRgb(t.text).join(','),
      '--on-accent': onColor(t.accent)
    };
    var css = ':root{' + Object.keys(v).map(function (k) { return k + ':' + v[k] + ';'; }).join('') + '}';
    // Tema terang: pastikan teks di atas foto (kartu galeri) tetap putih agar terbaca.
    if (!dark) {
      css += '.g-item,.g-item .title,.related-card,.related-content .title{color:#f4f6f0;}';
    }
    return { css: css, bg: t.bg };
  }

  function apply(t) {
    var out = buildCss(t);
    var el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(el);
    }
    if (el.textContent !== out.css) el.textContent = out.css;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', out.bg);
  }

  // ---------- Cache di browser ----------
  function readCache() {
    try { var raw = localStorage.getItem(CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeCache(t) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(t)); } catch (e) {}
  }

  // 1) langsung pakai tema yang tersimpan di browser (kalau ada)
  var cached = readCache();
  if (cached) apply(cached);

  // ---------- Ambil tema terbaru dari Supabase ----------
  function withCreds(cb) {
    if (typeof SUPABASE_URL !== 'undefined' && typeof SUPABASE_ANON_KEY !== 'undefined') return cb(SUPABASE_URL, SUPABASE_ANON_KEY);
    // Halaman yang tidak memuat supabase-config.js: muat sendiri.
    var s = document.createElement('script');
    s.src = '/js/supabase-config.js';
    s.onload = function () {
      if (typeof SUPABASE_URL !== 'undefined') cb(SUPABASE_URL, SUPABASE_ANON_KEY);
    };
    document.head.appendChild(s);
  }

  function fetchRemote() {
    withCreds(function (url, key) {
      if (String(url).indexOf('GANTI_') !== -1) return;
      fetch(url + '/rest/v1/' + TABLE + '?select=nilai&kunci=eq.' + KEY + '&limit=1', {
        headers: { apikey: key, Authorization: 'Bearer ' + key },
        cache: 'no-store'
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          if (!rows) return;
          // Tabel ada tapi belum ada baris tema -> tema bawaan (dan hapus cache lama)
          var remote = rows.length ? normalize(rows[0].nilai) : normalize(DEFAULT);
          writeCache(remote);
          apply(remote);
        })
        .catch(function () { /* offline / gagal: tetap pakai tema yang sedang tampil */ });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fetchRemote);
  else fetchRemote();

  // ---------- API untuk panel admin ----------
  window.PagoraTema = {
    PRESETS: PRESETS,
    DEFAULT: DEFAULT,
    TABLE: TABLE,
    KEY: KEY,
    normalize: normalize,
    apply: apply,
    saveLocal: writeCache,
    isHex: isHex
  };
})();
