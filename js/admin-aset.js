// ===================== ADMIN: KELOLA ASET =====================
// Tabel "aset" di Supabase (lihat supabase/aset.sql). Dimuat setelah admin.js.
(function () {
  const client = (typeof getSupabaseClient === 'function') ? getSupabaseClient() : null;
  if (!client) return;

  const form = document.getElementById('asetForm');
  const list = document.getElementById('asetList');
  const formError = document.getElementById('asetFormError');
  const editingId = document.getElementById('asetEditingId');
  const formMode = document.getElementById('asetFormMode');
  const submitBtn = document.getElementById('asetSubmitBtn');
  const cancelBtn = document.getElementById('asetCancelBtn');
  let rows = [];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resetForm() {
    form.reset();
    document.getElementById('aJumlah').value = 1;
    editingId.value = '';
    formMode.textContent = 'Tambah Aset';
    submitBtn.textContent = 'Simpan Aset';
    cancelBtn.style.display = 'none';
    formError.style.display = 'none';
  }
  cancelBtn.addEventListener('click', resetForm);

  async function loadList() {
    list.innerHTML = '<p class="muted">Memuat data…</p>';
    const { data, error } = await client.from('aset').select('*').order('created_at', { ascending: true });
    if (error) {
      list.innerHTML = `<p class="error-text">Gagal memuat data: ${esc(error.message)}. Pastikan supabase/aset.sql sudah dijalankan.</p>`;
      return;
    }
    rows = data || [];
    if (!rows.length) {
      list.innerHTML = '<p class="muted">Belum ada aset. Tambahkan lewat form di atas.</p>';
      return;
    }
    list.innerHTML = rows.map((r, i) => `
      <div class="admin-list-item aset-admin-item">
        <div class="admin-list-info">
          <span class="tag">No ${i + 1} · Jumlah ${esc(r.jumlah)}</span>
          <span class="title">${esc(r.nama_aset)}</span>
          <span class="meta">${esc(r.keterangan) || '-'}</span>
        </div>
        <div class="admin-list-actions">
          <button class="btn btn-solide" data-aset-edit="${r.id}" style="padding:8px 16px;font-size:12px;">Edit</button>
          <button class="btn btn-solide" data-aset-delete="${r.id}" style="padding:8px 16px;font-size:12px;border-color:#ff5c5c;color:#ff8080;">Hapus</button>
        </div>
      </div>`).join('');

    list.querySelectorAll('[data-aset-edit]').forEach(b =>
      b.addEventListener('click', () => startEdit(b.dataset.asetEdit)));
    list.querySelectorAll('[data-aset-delete]').forEach(b =>
      b.addEventListener('click', () => removeItem(b.dataset.asetDelete)));
  }

  function startEdit(id) {
    const r = rows.find(x => String(x.id) === String(id));
    if (!r) return;
    editingId.value = r.id;
    document.getElementById('aNama').value = r.nama_aset || '';
    document.getElementById('aJumlah').value = r.jumlah ?? 0;
    document.getElementById('aKet').value = r.keterangan || '';
    formMode.textContent = 'Edit Aset';
    submitBtn.textContent = 'Simpan Perubahan';
    cancelBtn.style.display = 'inline-flex';
    document.getElementById('asetAdmin').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function removeItem(id) {
    const ok = await appConfirm('Hapus aset ini dari daftar? Tindakan ini tidak dapat dibatalkan.', { danger: true, confirmText: 'Ya, hapus' });
    if (!ok) return;
    const { error } = await client.from('aset').delete().eq('id', id);
    if (error) { appToast('Gagal menghapus: ' + error.message, 'error'); return; }
    appToast('Aset berhasil dihapus.');
    if (String(editingId.value) === String(id)) resetForm();
    loadList();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.style.display = 'none';
    submitBtn.disabled = true;
    try {
      const nama = document.getElementById('aNama').value.trim();
      const jumlah = parseInt(document.getElementById('aJumlah').value, 10);
      if (!nama) throw new Error('Nama aset tidak boleh kosong.');
      if (!Number.isInteger(jumlah) || jumlah < 0) throw new Error('Jumlah harus berupa angka 0 atau lebih.');
      const payload = { nama_aset: nama, jumlah, keterangan: document.getElementById('aKet').value.trim() };

      const id = editingId.value;
      const { error } = id
        ? await client.from('aset').update(payload).eq('id', id)
        : await client.from('aset').insert(payload);
      if (error) throw new Error(error.message);

      appToast(id ? 'Perubahan aset disimpan.' : 'Aset baru berhasil ditambahkan.');
      resetForm();
      loadList();
    } catch (err) {
      formError.textContent = err.message;
      formError.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Muat daftar hanya saat admin sudah login (RLS tulis butuh sesi login)
  client.auth.getSession().then(({ data: { session } }) => { if (session) loadList(); });
  client.auth.onAuthStateChange((_ev, session) => { if (session) loadList(); });
})();
