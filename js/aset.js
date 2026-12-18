// ===================== HALAMAN ASET =====================
// Sumber data: tabel "aset" di Supabase (kolom: nama_aset, jumlah, keterangan).
// Nomor ditampilkan otomatis berurutan (1, 2, 3, ...) sesuai urutan input.

(function () {
  const body = document.getElementById('asetBody');
  const search = document.getElementById('asetSearch');
  const countEl = document.getElementById('asetCount');
  let rows = [];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function render() {
    const q = (search.value || '').trim().toLowerCase();
    const list = rows.filter(r =>
      !q || (r.nama_aset || '').toLowerCase().includes(q) || (r.keterangan || '').toLowerCase().includes(q)
    );
    if (!list.length) {
      body.innerHTML = `<tr><td colspan="4" class="aset-empty">${rows.length ? 'Tidak ada aset yang cocok.' : 'Belum ada data aset.'}</td></tr>`;
    } else {
      body.innerHTML = list.map(r => {
        const no = rows.indexOf(r) + 1; // nomor tetap walau sedang dicari
        return `<tr>
          <td>${no}</td>
          <td>${esc(r.nama_aset)}</td>
          <td>${esc(r.jumlah)}</td>
          <td>${esc(r.keterangan) || '-'}</td>
        </tr>`;
      }).join('');
    }
    countEl.textContent = rows.length ? `${list.length} dari ${rows.length} aset` : '';
  }

  async function load() {
    const client = (typeof getSupabaseClient === 'function') ? getSupabaseClient() : null;
    if (!client) {
      body.innerHTML = '<tr><td colspan="4" class="aset-empty">Data belum bisa dimuat (Supabase belum dikonfigurasi).</td></tr>';
      return;
    }
    try {
      const { data, error } = await client
        .from('aset')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      rows = data || [];
      render();
    } catch (e) {
      console.warn('Gagal memuat aset', e);
      body.innerHTML = '<tr><td colspan="4" class="aset-empty">Gagal memuat data aset. Coba muat ulang halaman.</td></tr>';
    }
  }

  search.addEventListener('input', render);
  load();
})();
