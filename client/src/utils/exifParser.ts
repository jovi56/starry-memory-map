// Pure TypeScript JPEG EXIF GPS + DateTime parser, client-side image compressor,
// and real binary-EXIF demo travel photo generator (zero external dependencies).

export interface ParsedExifInfo {
  lng: number | null;
  lat: number | null;
  takenDate: string; // YYYY-MM-DD or ''
  cameraModel: string;
  hasGps: boolean;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function readTagString(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean
): string {
  if (count <= 4) {
    return readAscii(view, entryOffset + 8, count);
  }
  const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (valueOffset < 0 || valueOffset >= view.byteLength) return '';
  return readAscii(view, valueOffset, Math.min(count, 64));
}

function normalizeExifDate(raw: string): string {
  // Format usually "YYYY:MM:DD HH:MM:SS"
  const m = raw.match(/(\d{4})[:\-/](\d{2})[:\-/](\d{2})/);
  if (!m) return '';
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function parseIfdGps(
  view: DataView,
  tiffStart: number,
  gpsOffset: number,
  littleEndian: boolean
): { lng: number | null; lat: number | null } {
  const dirStart = tiffStart + gpsOffset;
  if (dirStart + 2 > view.byteLength) return { lng: null, lat: null };
  const entries = view.getUint16(dirStart, littleEndian);

  let latRef = 'N';
  let lngRef = 'E';
  let latVal: number | null = null;
  let lngVal: number | null = null;

  for (let i = 0; i < entries; i++) {
    const entryOffset = dirStart + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);

    if (tag === 0x0001) {
      latRef = readTagString(view, tiffStart, entryOffset, count, littleEndian).toUpperCase() || 'N';
    } else if (tag === 0x0003) {
      lngRef = readTagString(view, tiffStart, entryOffset, count, littleEndian).toUpperCase() || 'E';
    } else if (tag === 0x0002 && count === 3) {
      const valOff = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
      const deg = readRational(view, valOff, littleEndian);
      const min = readRational(view, valOff + 8, littleEndian);
      const sec = readRational(view, valOff + 16, littleEndian);
      latVal = deg + min / 60 + sec / 3600;
    } else if (tag === 0x0004 && count === 3) {
      const valOff = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
      const deg = readRational(view, valOff, littleEndian);
      const min = readRational(view, valOff + 8, littleEndian);
      const sec = readRational(view, valOff + 16, littleEndian);
      lngVal = deg + min / 60 + sec / 3600;
    }
  }

  if (latVal === null || lngVal === null || Number.isNaN(latVal) || Number.isNaN(lngVal)) {
    return { lng: null, lat: null };
  }
  if (latRef === 'S') latVal = -latVal;
  if (lngRef === 'W') lngVal = -lngVal;

  if (
    Math.abs(latVal) < 0.0001 &&
    Math.abs(lngVal) < 0.0001
  ) {
    return { lng: null, lat: null };
  }
  if (latVal < -90 || latVal > 90 || lngVal < -180 || lngVal > 180) {
    return { lng: null, lat: null };
  }

  return {
    lng: Number(lngVal.toFixed(6)),
    lat: Number(latVal.toFixed(6)),
  };
}

export async function parseExifFromFile(file: File): Promise<ParsedExifInfo> {
  const fallbackDate = file.lastModified
    ? new Date(file.lastModified).toISOString().slice(0, 10)
    : '';
  const empty: ParsedExifInfo = {
    lng: null,
    lat: null,
    takenDate: fallbackDate,
    cameraModel: '',
    hasGps: false,
  };

  try {
    // Only need the header (first 256 KB covers APP1 EXIF on all cameras/phones)
    const slice = file.slice(0, 262144);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return empty; // Not a JPEG
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2) break;

      if (marker === 0xe1 && offset + 10 < view.byteLength) {
        const header = readAscii(view, offset + 4, 6);
        if (header === 'Exif') {
          const tiffStart = offset + 10;
          if (tiffStart + 8 > view.byteLength) return empty;
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          if (!littleEndian && byteOrder !== 0x4d4d) return empty;
          if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) return empty;

          const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
          const ifd0Start = tiffStart + ifd0Offset;
          if (ifd0Start + 2 > view.byteLength) return empty;

          const ifd0Count = view.getUint16(ifd0Start, littleEndian);
          let exifIfdPtr = 0;
          let gpsIfdPtr = 0;
          let dateTime = '';
          let cameraModel = '';

          for (let i = 0; i < ifd0Count; i++) {
            const entry = ifd0Start + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, littleEndian);
            const count = view.getUint32(entry + 4, littleEndian);

            if (tag === 0x0110) {
              cameraModel = readTagString(view, tiffStart, entry, count, littleEndian);
            } else if (tag === 0x0132) {
              dateTime = normalizeExifDate(readTagString(view, tiffStart, entry, count, littleEndian));
            } else if (tag === 0x8769) {
              exifIfdPtr = view.getUint32(entry + 8, littleEndian);
            } else if (tag === 0x8825) {
              gpsIfdPtr = view.getUint32(entry + 8, littleEndian);
            }
          }

          if (exifIfdPtr > 0) {
            const exifStart = tiffStart + exifIfdPtr;
            if (exifStart + 2 <= view.byteLength) {
              const exifCount = view.getUint16(exifStart, littleEndian);
              for (let i = 0; i < exifCount; i++) {
                const entry = exifStart + 2 + i * 12;
                if (entry + 12 > view.byteLength) break;
                const tag = view.getUint16(entry, littleEndian);
                const count = view.getUint32(entry + 4, littleEndian);
                if (tag === 0x9003 || tag === 0x9004) {
                  const orig = normalizeExifDate(
                    readTagString(view, tiffStart, entry, count, littleEndian)
                  );
                  if (orig) {
                    dateTime = orig;
                    break;
                  }
                }
              }
            }
          }

          let lng: number | null = null;
          let lat: number | null = null;
          if (gpsIfdPtr > 0) {
            const gps = parseIfdGps(view, tiffStart, gpsIfdPtr, littleEndian);
            lng = gps.lng;
            lat = gps.lat;
          }

          return {
            lng,
            lat,
            takenDate: dateTime || fallbackDate,
            cameraModel,
            hasGps: lng !== null && lat !== null,
          };
        }
      }

      offset += 2 + segLen;
    }

    return empty;
  } catch {
    return empty;
  }
}

export function haversineKmClient(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Resize & compress large phone photos before upload (keeps upload super fast on mobile 4G/WeChat H5)
export async function compressImageFile(file: File, maxDim = 1280, quality = 0.82): Promise<File> {
  if (file.type === 'image/gif') {
    return file;
  }
  if (file.size <= 450 * 1024 && file.type === 'image/jpeg') {
    return file;
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const safeName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([blob], safeName, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

// --- Real Binary APP1 Exif GPS + DateTime Injector for the built-in 6-photo Demo Pack ---
function toDmsRationals(decimal: number): [number, number, number] {
  const abs = Math.abs(decimal);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60 * 100);
  return [d, m, s]; // seconds denominator = 100
}

function buildExifApp1Segment(lng: number, lat: number, dateStr: string): Uint8Array {
  // Little-endian TIFF layout:
  // 0..7: TIFF Header ('II', 42, ifd0Offset=8)
  // 8..47: IFD0 (3 entries: 0x0132 DateTime, 0x8769 ExifIFD, 0x8825 GPSIFD) + next=0 -> 2 + 3*12 + 4 = 42 bytes (8..49)
  // 50..69: DateTime ASCII "YYYY:MM:DD 18:30:00\0" (20 bytes)
  // 70..123: GPS IFD (4 entries: LatRef, Lat, LngRef, Lng) + next=0 -> 2 + 4*12 + 4 = 54 bytes (70..123)
  // 124..147: Lat 3 rationals (24 bytes)
  // 148..171: Lng 3 rationals (24 bytes)
  // Total TIFF payload = 172 bytes
  const tiffLen = 172;
  const segPayloadLen = 6 + tiffLen; // "Exif\0\0" + TIFF
  const buf = new ArrayBuffer(4 + segPayloadLen);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // APP1 marker + length (length includes itself: 2 bytes)
  view.setUint16(0, 0xffe1, false);
  view.setUint16(2, segPayloadLen + 2, false);
  // "Exif\0\0"
  bytes.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 4);

  const t0 = 10;
  // TIFF header (Little Endian)
  bytes[t0] = 0x49;
  bytes[t0 + 1] = 0x49;
  view.setUint16(t0 + 2, 0x002a, true);
  view.setUint32(t0 + 4, 8, true);

  // IFD0 at t0 + 8 (2 entries: DateTime + GPSIFD)
  const ifd0 = t0 + 8;
  view.setUint16(ifd0, 2, true);

  // Entry 0: DateTime (0x0132), ASCII(2), count=20, offset=50
  view.setUint16(ifd0 + 2, 0x0132, true);
  view.setUint16(ifd0 + 4, 2, true);
  view.setUint32(ifd0 + 6, 20, true);
  view.setUint32(ifd0 + 10, 50, true);

  // Entry 1: GPSInfoIFDPointer (0x8825), LONG(4), count=1, value=70
  view.setUint16(ifd0 + 14, 0x8825, true);
  view.setUint16(ifd0 + 16, 4, true);
  view.setUint32(ifd0 + 18, 1, true);
  view.setUint32(ifd0 + 22, 70, true);

  // Next IFD = 0
  view.setUint32(ifd0 + 26, 0, true);

  // DateTime string at t0 + 50
  const formattedDate = `${dateStr.replace(/-/g, ':')} 17:45:00`;
  for (let i = 0; i < 19; i++) {
    bytes[t0 + 50 + i] = formattedDate.charCodeAt(i) || 0x20;
  }
  bytes[t0 + 69] = 0;

  // GPS IFD at t0 + 70 (4 entries)
  const gps = t0 + 70;
  view.setUint16(gps, 4, true);

  // GPSLatitudeRef (0x0001)
  view.setUint16(gps + 2, 0x0001, true);
  view.setUint16(gps + 4, 2, true);
  view.setUint32(gps + 6, 2, true);
  bytes[gps + 10] = lat >= 0 ? 0x4e : 0x53; // 'N' or 'S'
  bytes[gps + 11] = 0;

  // GPSLatitude (0x0002), RATIONAL(5), count=3, offset=124
  view.setUint16(gps + 14, 0x0002, true);
  view.setUint16(gps + 16, 5, true);
  view.setUint32(gps + 18, 3, true);
  view.setUint32(gps + 22, 124, true);

  // GPSLongitudeRef (0x0003)
  view.setUint16(gps + 26, 0x0003, true);
  view.setUint16(gps + 28, 2, true);
  view.setUint32(gps + 30, 2, true);
  bytes[gps + 34] = lng >= 0 ? 0x45 : 0x57; // 'E' or 'W'
  bytes[gps + 35] = 0;

  // GPSLongitude (0x0004), RATIONAL(5), count=3, offset=148
  view.setUint16(gps + 38, 0x0004, true);
  view.setUint16(gps + 40, 5, true);
  view.setUint32(gps + 42, 3, true);
  view.setUint32(gps + 46, 148, true);

  view.setUint32(gps + 50, 0, true);

  const [latD, latM, latS100] = toDmsRationals(lat);
  const [lngD, lngM, lngS100] = toDmsRationals(lng);

  // Lat rationals at t0 + 124
  view.setUint32(t0 + 124, latD, true);
  view.setUint32(t0 + 128, 1, true);
  view.setUint32(t0 + 132, latM, true);
  view.setUint32(t0 + 136, 1, true);
  view.setUint32(t0 + 140, latS100, true);
  view.setUint32(t0 + 144, 100, true);

  // Lng rationals at t0 + 148
  view.setUint32(t0 + 148, lngD, true);
  view.setUint32(t0 + 152, 1, true);
  view.setUint32(t0 + 156, lngM, true);
  view.setUint32(t0 + 160, 1, true);
  view.setUint32(t0 + 164, lngS100, true);
  view.setUint32(t0 + 168, 100, true);

  return bytes;
}

const DEMO_EXIF_SPOTS = [
  {
    filename: 'IMG_20250418_Guilin.jpg',
    title: '桂林·阳朔遇龙河',
    subtitle: '竹筏顺水漂过喀斯特群峰，晚风里都是山野气息',
    date: '2025-04-18',
    lng: 110.4215,
    lat: 24.7982,
    colors: ['#0c4a6e', '#0f766e', '#f59e0b'],
  },
  {
    filename: 'IMG_20250609_Qingdao.jpg',
    title: '青岛·八大关海风',
    subtitle: '红瓦绿树配冰镇啤酒，傍晚的海浪像橘子汽水',
    date: '2025-06-09',
    lng: 120.3471,
    lat: 36.0542,
    colors: ['#1e3a8a', '#0284c7', '#fb7185'],
  },
  {
    filename: 'IMG_20250814_Xian.jpg',
    title: '西安·大雁塔夜色',
    subtitle: '长安灯火亮起的一刻，仿佛穿越回了盛唐夏夜',
    date: '2025-08-14',
    lng: 108.9641,
    lat: 34.2196,
    colors: ['#312e81', '#7c2d12', '#f59e0b'],
  },
  {
    filename: 'IMG_20250922_Dunhuang.jpg',
    title: '敦煌·鸣沙山银河',
    subtitle: '赤脚爬上沙丘等日落，入夜后头顶是触手可及的星河',
    date: '2025-09-22',
    lng: 94.6688,
    lat: 40.0882,
    colors: ['#1e1b4b', '#9a3412', '#fde047'],
  },
  {
    filename: 'IMG_20251105_Suzhou.jpg',
    title: '苏州·平江路秋雨',
    subtitle: '听着评弹喝一壶碧螺春，小桥流水慢得刚刚好',
    date: '2025-11-05',
    lng: 120.6331,
    lat: 31.3145,
    colors: ['#0f172a', '#1d4ed8', '#38bdf8'],
  },
  {
    filename: 'IMG_20260116_Sanya.jpg',
    title: '三亚·天涯镇蓝白海湾',
    subtitle: '逃离冬天的寒潮，在椰林和海风里重启好心情',
    date: '2026-01-16',
    lng: 109.3352,
    lat: 18.2972,
    colors: ['#082f49', '#0284c7', '#34d399'],
  },
];

async function renderScenicJpegWithExif(spot: (typeof DEMO_EXIF_SPOTS)[number]): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 540;
  const ctx = canvas.getContext('2d')!;

  // Starry twilight gradient sky
  const grad = ctx.createLinearGradient(0, 0, 720, 540);
  grad.addColorStop(0, spot.colors[0]);
  grad.addColorStop(0.58, spot.colors[1]);
  grad.addColorStop(1, spot.colors[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 540);

  // Soft glowing moon/sun orb
  const orb = ctx.createRadialGradient(540, 140, 12, 540, 140, 160);
  orb.addColorStop(0, 'rgba(255,251,235,0.92)');
  orb.addColorStop(0.3, 'rgba(253,224,71,0.35)');
  orb.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, 720, 540);

  // Twinkling stars
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 137) % 690) + 15;
    const sy = ((i * 73) % 280) + 15;
    const sr = (i % 3) * 0.7 + 0.8;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.13})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized mountain / skyline silhouette
  ctx.fillStyle = 'rgba(4, 9, 25, 0.58)';
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.lineTo(0, 390);
  ctx.quadraticCurveTo(160, 290, 320, 385);
  ctx.quadraticCurveTo(500, 260, 720, 375);
  ctx.lineTo(720, 540);
  ctx.closePath();
  ctx.fill();

  // Caption glass card at bottom
  ctx.fillStyle = 'rgba(4, 8, 22, 0.62)';
  ctx.fillRect(28, 392, 664, 118);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 392, 664, 118);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`✦ ${spot.title}`, 52, 442);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(spot.subtitle, 52, 478);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '14px monospace';
  ctx.fillText(
    `EXIF GPS ${spot.lng.toFixed(4)}°E, ${spot.lat.toFixed(4)}°N  ·  ${spot.date}`,
    52,
    501
  );

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas encode failed'))),
      'image/jpeg',
      0.88
    );
  });

  const jpegBytes = new Uint8Array(await rawBlob.arrayBuffer());
  const exifSeg = buildExifApp1Segment(spot.lng, spot.lat, spot.date);

  // Splice APP1 right after SOI (0xFF 0xD8)
  const merged = new Uint8Array(2 + exifSeg.length + (jpegBytes.length - 2));
  merged[0] = jpegBytes[0];
  merged[1] = jpegBytes[1];
  merged.set(exifSeg, 2);
  merged.set(jpegBytes.subarray(2), 2 + exifSeg.length);

  return new File([merged], spot.filename, { type: 'image/jpeg' });
}

export async function generateDemoExifTravelPhotos(): Promise<File[]> {
  return Promise.all(DEMO_EXIF_SPOTS.map((spot) => renderScenicJpegWithExif(spot)));
}
