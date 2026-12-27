// Pembaca barcode: memakai pembaca bawaan HP (Android) bila ada, ditambah ZXing (iPhone dan semua HP).
window.Scanner = (() => {
  const FORMAT_ZX = ["EAN13", "EAN8", "UPCA", "UPCE", "Code128", "Code39", "Code93", "ITF", "Codabar"];
  const FORMAT_BAWAAN = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93", "itf", "codabar"];
  const kanvas = document.createElement("canvas");
  const ctx = kanvas.getContext("2d", { willReadFrequently: true });
  let video, stream, sesi = 0, bawaan = null, kamera = [], kameraId = null, senter = false;

  // Disiapkan sejak halaman dibuka supaya kamera langsung bisa membaca.
  ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => f.endsWith(".wasm") ? "zxing_reader.wasm" : f }, fireImmediately: true })?.catch?.(() => {});
  if ("BarcodeDetector" in window) {
    BarcodeDetector.getSupportedFormats().then(ada => {
      const f = FORMAT_BAWAAN.filter(x => ada.includes(x));
      if (f.includes("ean_13") && f.includes("code_128")) bawaan = new BarcodeDetector({ formats: f });
    }).catch(() => {});
  }

  const bersih = s => String(s || "").toUpperCase().replace(/[^A-Z0-9\-._\/]/g, "");

  // Barcode harus terbaca sama 2 kali dari gambar berbeda. Jenis tanpa angka pengaman dan gambar buram: 3 kali.
  const LEMAH = /^(itf|codabar|code_?39|upc_?e)/i;
  // Barcode produk (EAN/UPC) yang terlalu kecil atau buram sering terbaca sebagai angka lain berawalan 0. Karena itu
  // yang terlalu kecil ditolak (harus didekatkan), dan yang berawalan 0 dicek ulang dengan cara baca berbeda.
  const PRODUK = /^(ean|upc)/i, meragukan = b => PRODUK.test(b.jenis) && b.teks[0] === "0";

  /** Semua barcode di gambar: { teks, jenis, x, y } dengan x dan y titik tengahnya. */
  async function bacaZX(gambar, pilihan) {
    const h = await ZXingWASM.readBarcodes(gambar, {
      formats: FORMAT_ZX, tryHarder: true, tryRotate: false, tryInvert: false, tryDownscale: false, maxNumberOfSymbols: 4, ...pilihan
    });
    return h.filter(b => b.isValid && b.text).map(b => {
      const p = b.position, t = [p.topLeft, p.topRight, p.bottomLeft, p.bottomRight];
      return { teks: bersih(b.text), jenis: b.format, lebar: Math.hypot(p.topRight.x - p.topLeft.x, p.topRight.y - p.topLeft.y), x: t.reduce((a, c) => a + c.x, 0) / 4, y: t.reduce((a, c) => a + c.y, 0) / 4 };
    });
  }

  async function bukaStream(id) {
    const ukuran = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    return navigator.mediaDevices.getUserMedia({
      audio: false, video: id ? { deviceId: { exact: id }, ...ukuran } : { facingMode: { ideal: "environment" }, ...ukuran }
    });
  }

  async function pasang(s, nomor) {
    if (nomor !== sesi) { s.getTracks().forEach(t => t.stop()); return false; }
    stream?.getTracks().forEach(t => t.stop());
    stream = s; senter = false;
    video.srcObject = s;
    await video.play().catch(() => {});
    const jalur = s.getVideoTracks()[0];
    kameraId = jalur.getSettings?.().deviceId || kameraId;
    const bisa = jalur.getCapabilities?.() || {};
    if (bisa.focusMode?.includes("continuous")) jalur.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
    return true;
  }

  async function mulai(el, saatDapat) {
    berhenti();
    const nomor = ++sesi;
    video = el;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("tidak-didukung");
    if (!await pasang(await bukaStream(kameraId).catch(e => {
      if (!kameraId || e.name === "NotAllowedError") throw e;
      kameraId = null; return bukaStream();
    }), nomor)) return;

    const semua = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    const belakang = semua.filter(d => !/front|depan|user|facetime/i.test(d.label));
    kamera = belakang.length ? belakang : semua;
    // iPhone Pro: kamera gabungan bisa pindah lensa sendiri sehingga fokus jarak dekat.
    const dekat = /iPhone|iPad/.test(navigator.userAgent) && kamera.find(d => /triple|dual wide|tiga|ganda lebar/i.test(d.label));
    if (dekat && dekat.deviceId !== kameraId && !mulai.sudahPilih) {
      mulai.sudahPilih = true;
      try { await pasang(await bukaStream(dekat.deviceId), nomor); }
      catch { if (nomor === sesi) await pasang(await bukaStream(), nomor); }
    }
    putar(nomor, saatDapat);
  }

  /**
   * Tiap gambar dibaca dengan satu cara, bergantian: cara cepat paling sering, diselingi cara untuk
   * barcode yang buram (ditajamkan), kecil atau jauh (diperbesar), miring, dan berdiri.
   */
  const CARA = ["biasa", "tajam", "besar", "biasa", "miring", "tajam", "berdiri", "biasa", "miring2"];

  /** Untuk gambar buram: baris yang berdekatan dirata-rata supaya bintiknya hilang, lalu garisnya dipertegas. */
  function tajamkan(g) {
    const { width: w, height: h, data: d } = g, T = 15, L = 7, LONCAT = 4, tinggi = Math.floor((h - T) / LONCAT);
    const hasil = new ImageData(w, tinggi), o = hasil.data, jumlah = new Float32Array(w);
    for (let y = 0; y < T; y++) for (let x = 0; x < w; x++) jumlah[x] += d[(y * w + x) * 4 + 1];
    for (let b = 0; b < tinggi; b++) {
      let geser = 0;
      for (let i = -L; i <= L; i++) geser += jumlah[Math.max(0, Math.min(w - 1, i))];
      for (let x = 0; x < w; x++) {
        const v = jumlah[x] / T, n = v + 2 * (v - geser / (T * (2 * L + 1))), p = (b * w + x) * 4;
        o[p] = o[p + 1] = o[p + 2] = n; o[p + 3] = 255;
        geser += jumlah[Math.min(w - 1, x + L + 1)] - jumlah[Math.max(0, x - L)];
      }
      for (let k = 0; k < LONCAT; k++) { const a = (b * LONCAT + k) * w, z = a + T * w; for (let x = 0; x < w; x++) jumlah[x] += d[(z + x) * 4 + 1] - d[(a + x) * 4 + 1]; }
    }
    return { hasil, y: v => v * LONCAT + T / 2 };
  }

  async function baca(cara, vw, vh) {
    const kotak = video.getBoundingClientRect(), skala = Math.max(kotak.width / vw, kotak.height / vh);
    const lebar = Math.min(vw, kotak.width / skala), tinggi = Math.min(kotak.width * .4, 240) / skala; // sama dengan kotak kuning di layar
    const s = cara === "besar" ? { w: lebar * .55, h: tinggi * .8, k: 2 } : cara === "biasa" || cara === "tajam" ? { w: lebar, h: Math.min(vh, tinggi * 1.25), k: 1 } : { w: lebar, h: Math.min(vh, lebar * .9), k: 1 };
    const k = Math.min(s.k, 1280 / s.w), sudut = cara === "miring" ? .61 : cara === "miring2" ? -.61 : 0;
    const w = kanvas.width = Math.round(s.w * k), h = kanvas.height = Math.round(s.h * k);
    ctx.setTransform(1, 0, 0, 1, w / 2, h / 2); ctx.rotate(sudut);
    ctx.drawImage(video, (vw - s.w) / 2, (vh - s.h) / 2, s.w, s.h, -w / 2, -h / 2, w, h);
    let hasil;
    if (bawaan && cara === "biasa") hasil = (await bawaan.detect(kanvas)).map(b => ({ teks: bersih(b.rawValue), jenis: b.format, lebar: Math.max(b.boundingBox.width, b.boundingBox.height), x: b.boundingBox.x + b.boundingBox.width / 2, y: b.boundingBox.y + b.boundingBox.height / 2 }));
    else if (cara === "tajam" || cara === "besar") { const t = tajamkan(ctx.getImageData(0, 0, w, h)); hasil = (await bacaZX(t.hasil)).map(b => ({ ...b, y: t.y(b.y) })); }
    else hasil = await bacaZX(ctx.getImageData(0, 0, w, h), { tryRotate: cara === "berdiri" });
    // Hanya barcode yang titik tengahnya di dalam kotak kuning, dan yang paling dekat ke tengah.
    return hasil.filter(b => b.teks && !(PRODUK.test(b.jenis) && b.lebar / k < (b.teks.length > 8 ? 95 : 67) * 2.2)).map(b => {
      const x = (b.x - w / 2) / k, y = (b.y - h / 2) / k, c = Math.cos(sudut), n = Math.sin(sudut);
      return { ...b, dx: x * c + y * n, dy: y * c - x * n };
    }).filter(b => Math.abs(b.dy) < tinggi * .55 && Math.abs(b.dx) < lebar * .47).sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
  }

  async function putar(nomor, saatDapat) {
    let calon = "", kali = 0, waktu = 0, ke = 0, saat = -1, jeda = 0;
    while (nomor === sesi) {
      await new Promise(r => requestAnimationFrame(r));
      if (nomor !== sesi) return;
      const vw = video.videoWidth, vh = video.videoHeight, kini = performance.now();
      if (!vw || video.readyState < 2) continue;
      // Gambar yang sama tidak dibaca dua kali, supaya pengecekan ulang memakai gambar yang berbeda.
      if (video.currentTime === saat && kini - jeda < 120) continue;
      saat = video.currentTime; jeda = kini;
      const cara = !kali ? CARA[ke++ % CARA.length] : calon.ragu ? ["biasa", "tajam", "besar"][ke++ % 3] : calon.cara;
      let b;
      try { b = await baca(cara, vw, vh); } catch { if (cara === "biasa") bawaan = null; }
      if (nomor !== sesi) return;
      if (kali && performance.now() - waktu > 1200) kali = 0;
      if (!b) { if (kali && ++calon.gagal > (calon.ragu ? 5 : 2)) kali = 0; continue; }
      if (kali && b.teks === calon.teks) { kali++; calon.semua.add(cara); }
      else { calon = { teks: b.teks, cara, gagal: 0, ragu: meragukan(b), semua: new Set([cara]) }; kali = 1; }
      waktu = performance.now();
      const perlu = calon.ragu ? 4 : LEMAH.test(b.jenis) || cara === "tajam" || cara === "besar" ? 3 : 2;
      if (kali >= perlu && (!calon.ragu || calon.semua.size > 1)) { berhenti(); saatDapat(b.teks); return; }
    }
  }

  function berhenti() {
    sesi++;
    stream?.getTracks().forEach(t => t.stop());
    stream = null;
    if (video) video.srcObject = null;
  }

  return {
    mulai, berhenti,
    adaSenter: () => !!stream?.getVideoTracks()[0]?.getCapabilities?.().torch,
    async senter() {
      const t = stream?.getVideoTracks()[0];
      if (!t) return false;
      await t.applyConstraints({ advanced: [{ torch: !senter }] });
      return senter = !senter;
    },
    jumlahKamera: () => kamera.length,
    async ganti() {
      if (kamera.length < 2) return;
      const i = kamera.findIndex(k => k.deviceId === kameraId), k = kamera[(i + 1) % kamera.length];
      const nomor = sesi;
      stream?.getTracks().forEach(t => t.stop());
      await pasang(await bukaStream(k.deviceId), nomor);
      kameraId = k.deviceId;
    },
    async dariFoto(file) {
      const g = await createImageBitmap(file).catch(() => null);
      const semua = await bacaZX(file, { tryRotate: true, tryDownscale: true });
      if (semua.length < 2 || !g) return semua[0]?.teks || "";
      return semua.sort((a, b) => Math.hypot(a.x - g.width / 2, a.y - g.height / 2) - Math.hypot(b.x - g.width / 2, b.y - g.height / 2))[0].teks; // yang paling tengah
    }
  };
})();
