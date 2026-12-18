// ===================== ADMIN: TEMA WARNA SITUS =====================
// Mengatur tema warna dari Panel Admin. Pratinjau langsung diterapkan ke halaman admin;
// tema baru berlaku untuk semua pengunjung setelah tombol "Simpan Tema" ditekan.
// Dibutuhkan: /js/tema.js, tabel "pengaturan_situs" (lihat setup-tema.sql).

(function () {
  var T = window.PagoraTema;
  var panel = document.getElementById('temaAdmin');
  if (!T || !panel) return;

  var presetsEl = document.getElementById('temaPresets');
  var saveBtn = document.getElementById('temaSaveBtn');
  var resetBtn = document.getElementById('temaResetBtn');
  var errEl = document.getElementById('temaError');
  var KEYS = ['accent', 'accent2', 'bg', 'text'];
  var ID = { accent: 'tAccent', accent2: 'tAccent2', bg: 'tBg', text: 'tText' };

  var current = T.normalize(T.DEFAULT);
  var loaded = false;

  function getClient() {
    return (typeof getSupabaseClient === 'function') ? getSupabaseClient() : null;
  }
  function showErr(msg) { errEl.textContent = msg; errEl.style.display = 'block'; }
  function hideErr() { errEl.style.display = 'none'; }

  // ----- tampilan kartu preset -----
  function renderPresets() {
    presetsEl.innerHTML = Object.keys(T.PRESETS).map(function (id) {
      var p = T.PRESETS[id];
      return '<button type="button" class="tema-preset' + (current.preset === id ? ' active' : '') + '" data-preset="' + id + '">' +
        '<span class="sw"><i class="w2" style="background:' + p.bg + '"></i><i style="background:' + p.accent + '"></i><i style="background:' + p.accent2 + '"></i></span>' +
        '<b>' + p.nama + '</b></button>';
    }).join('');
    presetsEl.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = T.PRESETS[btn.dataset.preset];
        setTheme({ preset: btn.dataset.preset, accent: p.accent, accent2: p.accent2, bg: p.bg, text: p.text });
      });
    });
  }

  function syncInputs() {
    KEYS.forEach(function (k) {
      var picker = document.getElementById(ID[k]);
      var hex = document.getElementById(ID[k] + 'Hex');
      picker.value = current[k];
      if (document.activeElement !== hex) hex.value = current[k];
    });
  }

  function setTheme(t) {
    current = T.normalize(t);
    T.apply(current);      // pratinjau langsung
    renderPresets();
    syncInputs();
    hideErr();
  }

  // ----- input warna manual -----
  KEYS.forEach(function (k) {
    var picker = document.getElementById(ID[k]);
    var hex = document.getElementById(ID[k] + 'Hex');
    picker.addEventListener('input', function () {
      var t = Object.assign({}, current, { preset: 'custom' });
      t[k] = picker.value;
      setTheme(t);
    });
    hex.addEventListener('input', function () {
      var v = hex.value.trim();
      if (v && v[0] !== '#') v = '#' + v;
      if (!T.isHex(v)) return; // tunggu sampai 6 digit hex lengkap
      var t = Object.assign({}, current, { preset: 'custom' });
      t[k] = v.toLowerCase();
      setTheme(t);
    });
    hex.addEventListener('blur', function () { hex.value = current[k]; });
  });

  // ----- ambil tema tersimpan -----
  async function loadSaved() {
    var client = getClient();
    if (!client) return;
    var res = await client.from(T.TABLE).select('nilai').eq('kunci', T.KEY).maybeSingle();
    if (res.error) {
      showErr('Tema belum bisa dimuat: ' + res.error.message + '. Pastikan setup-tema.sql sudah dijalankan di Supabase.');
      return;
    }
    loaded = true;
    setTheme(res.data ? res.data.nilai : T.DEFAULT);
  }

  // ----- simpan -----
  async function save(theme) {
    var client = getClient();
    if (!client) { showErr('Supabase belum dikonfigurasi.'); return false; }
    var res = await client.from(T.TABLE).upsert(
      { kunci: T.KEY, nilai: theme, updated_at: new Date().toISOString() },
      { onConflict: 'kunci' }
    );
    if (res.error) {
      showErr('Gagal menyimpan tema: ' + res.error.message + '. Pastikan setup-tema.sql sudah dijalankan di Supabase.');
      return false;
    }
    T.saveLocal(theme);
    return true;
  }

  saveBtn.addEventListener('click', async function () {
    hideErr();
    saveBtn.disabled = true;
    var ok = await save(current);
    saveBtn.disabled = false;
    if (ok && window.appToast) appToast('Tema warna berhasil disimpan untuk seluruh situs.');
  });

  resetBtn.addEventListener('click', async function () {
    var ok = window.appConfirm
      ? await appConfirm('Kembalikan tema warna ke bawaan (Lime Olahraga) untuk seluruh situs?', { confirmText: 'Ya, kembalikan' })
      : true;
    if (!ok) return;
    hideErr();
    setTheme(T.DEFAULT);
    var saved = await save(current);
    if (saved && window.appToast) appToast('Tema dikembalikan ke bawaan.');
  });

  // Panel baru terlihat setelah admin login -> muat saat dashboard tampil.
  var dash = document.getElementById('dashboard');
  function maybeLoad() {
    if (!loaded && dash.style.display !== 'none') loadSaved();
  }
  new MutationObserver(maybeLoad).observe(dash, { attributes: true, attributeFilter: ['style'] });
  renderPresets();
  syncInputs();
  maybeLoad();
})();
