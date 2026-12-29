// PENGATURAN WEBSITE EXPIRED & OWNUSE
// Tempel link Aplikasi Web dari Google Apps Script di antara tanda kutip (yang berakhiran /exec).
// Selama masih kosong, website berjalan dalam MODE CONTOH dan data tidak tersimpan.
window.API_URL = "https://script.google.com/macros/s/AKfycbyLFcjgQ6GzosXYMHO8eBnAtmQzfCbhyPH1v0qbABn5pyCiGlKf-ed4205WJEK8sABo3Q/exec";

// Link Aplikasi Web Apps Script milik Ownuse (Sheet OWN USE REQUEST_TRACKING). Data ownuse tetap masuk ke sana.
window.OWNUSE_URL = "https://script.google.com/macros/s/AKfycbyDu0BvNvmLaXT-xlkGOa8O5I55n_wcxErHGw76-my6C96BhRM8jTxYLUcLxmgcs06y/exec";

// Daftar awal agar pilihan toko langsung muncul saat website dibuka.
// Daftar resmi, email, dan password toko ada di tab DAFTAR TOKO pada Google Sheet. Jangan ditulis di sini,
// karena file ini bisa dilihat siapa saja.
window.TOKO_AWAL = [
  { kode: "PDGD" },
  { kode: "XGDE" },
  { kode: "CAMN" },
  { kode: "XJTL" },
  { kode: "XRGG" },
  { kode: "XCGR" },
  { kode: "LPKJ" },
  { kode: "TMNI" },
  { kode: "TVOY" }
];
