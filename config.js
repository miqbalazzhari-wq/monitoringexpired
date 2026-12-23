// PENGATURAN WEBSITE MONITORING EXPIRED
// Tempel link Aplikasi Web dari Google Apps Script di antara tanda kutip (yang berakhiran /exec).
// Selama masih kosong, website berjalan dalam MODE CONTOH dan data tidak tersimpan.
window.API_URL = "https://script.google.com/macros/s/AKfycbxfvF8cahBu1Ih3oTDzDhC3ic0JVebOdCVd33ATthrDnr2r80HOtGOFcWPdh1a6bu4aRw/exec";

// Daftar awal agar pilihan toko langsung muncul saat website dibuka.
// Daftar resminya ada di tab DAFTAR TOKO pada Google Sheet dan diperbarui otomatis.
window.TOKO_AWAL = [
  { kode: "PDGD", nomor: "GK2002", email: "gk2002.pdgd@mrdiy.com" },
  { kode: "XGDE", nomor: "GK4006", email: "gk4006xgde@mrdiy.com" },
  { kode: "CAMN", nomor: "JW1019", email: "jw1019camn@mrdiy.com" },
  { kode: "XJTL", nomor: "GK6004", email: "gk6004xjtl@mrdiy.com" },
  { kode: "XRGG", nomor: "GE7003", email: "ge7003xrgg@mrdiy.com" },
  { kode: "XCGR", nomor: "GE5005", email: "ge5005xcgr@mrdiy.com" },
  { kode: "LPKJ", nomor: "GE5002", email: "ge5002lpkj@mrdiy.com" },
  { kode: "TMNI", nomor: "GE2004", email: "ge2004tmni@mrdiy.com" },
  { kode: "TVOY", nomor: "GE1003", email: "ge1003tvoy@mrdiy.com" }
];
