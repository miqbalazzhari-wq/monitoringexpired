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

  async function bacaZX(gambar, teliti) {
    const h = await ZXingWASM.readBarcodes(gambar, {
      formats: FORMAT_ZX, tryHarder: true, tryRotate: teliti, tryInvert: false, tryDownscale: teliti, maxNumberOfSymbols: 1
    });
    return h.find(x => x.isValid && x.text)?.text;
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

  async function putar(nomor, saatDapat) {
    let terakhir = "", waktu = 0, ke = 0;
    while (nomor === sesi) {
      await new Promise(r => requestAnimationFrame(r));
      const vw = video.videoWidth, vh = video.videoHeight;
      if (nomor !== sesi) return;
      if (!vw || video.readyState < 2) continue;
      ke++;
      // Hanya bagian yang terlihat di bingkai yang dibaca: lebih cepat dan tidak salah ambil barcode lain.
      const kotak = video.getBoundingClientRect();
      const skala = Math.max(kotak.width / vw, kotak.height / vh);
      const lw = Math.min(vw, kotak.width / skala * 1.2), lh = Math.min(vh, kotak.width * .62 / skala);
      const kecil = Math.min(1, 1280 / lw);
      kanvas.width = Math.round(lw * kecil); kanvas.height = Math.round(lh * kecil);
      ctx.drawImage(video, (vw - lw) / 2, (vh - lh) / 2, lw, lh, 0, 0, kanvas.width, kanvas.height);
      let teks;
      try {
        if (bawaan && ke % 3) teks = (await bawaan.detect(kanvas))[0]?.rawValue;
        else teks = await bacaZX(ctx.getImageData(0, 0, kanvas.width, kanvas.height), ke % 4 === 0);
      } catch { if (ke % 3) bawaan = null; }
      if (nomor !== sesi) return;
      teks = bersih(teks);
      if (!teks) continue;
      // Harus terbaca sama dua kali supaya angkanya tidak keliru.
      if (teks === terakhir && performance.now() - waktu < 1500) { berhenti(); saatDapat(teks); return; }
      terakhir = teks; waktu = performance.now();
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
    async dariFoto(file) { return bersih(await bacaZX(file, true)); }
  };
})();
