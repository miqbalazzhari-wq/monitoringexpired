// PENGATURAN WEBSITE MONITORING EXPIRED
// Tempel link Aplikasi Web dari Google Apps Script di antara tanda kutip (yang berakhiran /exec).
// Selama masih kosong, website berjalan dalam MODE CONTOH dan data tidak tersimpan.
window.API_URL = "https://script.google.com/macros/s/AKfycbxfvF8cahBu1Ih3oTDzDhC3ic0JVebOdCVd33ATthrDnr2r80HOtGOFcWPdh1a6bu4aRw/exec";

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
