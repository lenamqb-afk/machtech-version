// MachTech Chấn – phần tính (chép theo src/MachTech.Brake.Core, C#). Mặt cắt máy: x+ = về phía cữ sau, y+ = lên.
(function (root) {
  "use strict";
  const PI = Math.PI, rad = d => d * PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------------------------------------------------------------- hình học
  const v2 = (x, y) => ({ x, y });
  const add = (a, b) => v2(a.x + b.x, a.y + b.y), sub = (a, b) => v2(a.x - b.x, a.y - b.y), mul = (a, k) => v2(a.x * k, a.y * k);
  const dir = r => v2(Math.cos(r), Math.sin(r)), left = a => v2(-a.y, a.x);
  function convex(p, tag) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const v of p) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { p, tag: tag || "", x0, x1, y0, y1 };
  }
  const rect = (a, b, c, d, tag) => convex([v2(Math.min(a, c), Math.min(b, d)), v2(Math.max(a, c), Math.min(b, d)), v2(Math.max(a, c), Math.max(b, d)), v2(Math.min(a, c), Math.max(b, d))], tag);
  function separated(a, b, tol) {
    const n = a.p.length;
    for (let i = 0; i < n; i++) {
      const e = sub(a.p[(i + 1) % n], a.p[i]); let ax = left(e); const l = Math.hypot(ax.x, ax.y);
      if (l < 1e-12) continue; ax = v2(ax.x / l, ax.y / l);
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const v of a.p) { const d = v.x * ax.x + v.y * ax.y; amin = Math.min(amin, d); amax = Math.max(amax, d); }
      for (const v of b.p) { const d = v.x * ax.x + v.y * ax.y; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
      if (amax < bmin + tol || bmax < amin + tol) return true;
    }
    return false;
  }
  function overlap(a, b, tol = 0.05) {
    if (a.x1 < b.x0 + tol || b.x1 < a.x0 + tol || a.y1 < b.y0 + tol || b.y1 < a.y0 + tol) return false;
    return !separated(a, b, tol) && !separated(b, a, tol);
  }

  // ---------------------------------------------------------------- dụng cụ, vật liệu, máy
  const MATERIALS = [
    { name: "Thép đen (SS400)", tensile: 450, k: 0.42, springback: 1.5, radiusFactor: 0.16 },
    { name: "Inox 304", tensile: 700, k: 0.44, springback: 3, radiusFactor: 0.2 },
    { name: "Nhôm 5052", tensile: 230, k: 0.40, springback: 2, radiusFactor: 0.13 },
    { name: "Tôn mạ kẽm", tensile: 400, k: 0.42, springback: 1.5, radiusFactor: 0.16 },
  ];
  const PUNCHES = [
    { name: "Dao thẳng 88° H100", kind: "straight", height: 100, tipAngle: 88, tipRadius: 0.8, width: 26, gooseDepth: 55, gooseFront: false, maxLoad: 100 },
    { name: "Dao thẳng 30° H100", kind: "straight", height: 100, tipAngle: 30, tipRadius: 0.6, width: 20, gooseDepth: 55, gooseFront: false, maxLoad: 60 },
    { name: "Dao cổ ngỗng 88° H120", kind: "goose", height: 120, tipAngle: 88, tipRadius: 0.8, width: 26, gooseDepth: 55, gooseFront: false, maxLoad: 60 },
    // mẫu dao theo catalog (114 = dao thẳng mảnh, 115 = cổ ngỗng; R0.2, góc 88°; chiều cao tính từ mũi tới vai kẹp)
    { name: "114A-2 thẳng 88° H95", kind: "straight", height: 95, tipAngle: 88, tipRadius: 0.2, width: 16, gooseDepth: 55, gooseFront: false, maxLoad: 50 },
    { name: "114B thẳng 88° H125", kind: "straight", height: 125, tipAngle: 88, tipRadius: 0.2, width: 16, gooseDepth: 55, gooseFront: false, maxLoad: 50 },
    { name: "114C thẳng 88° H150", kind: "straight", height: 150, tipAngle: 88, tipRadius: 0.2, width: 16, gooseDepth: 55, gooseFront: false, maxLoad: 45 },
    { name: "115A cổ ngỗng 88° H95", kind: "goose", height: 95, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 20, gooseFront: false, maxLoad: 50 },
    { name: "115B-1 cổ ngỗng 88° H120", kind: "goose", height: 120, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 35, gooseFront: false, maxLoad: 40 },
    { name: "115B-2 cổ ngỗng 88° H120", kind: "goose", height: 120, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 35, gooseFront: false, maxLoad: 40 },
    { name: "115B-3 cổ ngỗng 88° H120", kind: "goose", height: 120, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 45, gooseFront: false, maxLoad: 30 },
    { name: "115C-1 cổ ngỗng 88° H150", kind: "goose", height: 150, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 35, gooseFront: false, maxLoad: 35 },
    { name: "115C-2 cổ ngỗng 88° H150", kind: "goose", height: 150, tipAngle: 88, tipRadius: 0.2, width: 20, gooseDepth: 60, gooseFront: false, maxLoad: 30 },
    // dao 85° theo catalog 10.109–10.117 (chiều cao = mũi tới vai kẹp)
    { name: "10.109 thẳng 85° H120", kind: "straight", height: 120, tipAngle: 85, tipRadius: 1, width: 14, gooseDepth: 55, gooseFront: false, maxLoad: 80 },
    { name: "10.110 thẳng 85° H120", kind: "straight", height: 120, tipAngle: 85, tipRadius: 1, width: 8, gooseDepth: 55, gooseFront: false, maxLoad: 40 },
    { name: "10.111 thẳng 85° H120", kind: "straight", height: 120, tipAngle: 85, tipRadius: 0.25, width: 9, gooseDepth: 55, gooseFront: false, maxLoad: 80 },
    { name: "10.112 cổ ngỗng 85° H90", kind: "goose", height: 90, tipAngle: 85, tipRadius: 0.8, width: 18, gooseDepth: 30, gooseFront: false, maxLoad: 70 },
    { name: "10.113 cổ ngỗng 85° H90", kind: "goose", height: 90, tipAngle: 85, tipRadius: 0.8, width: 12, gooseDepth: 30, gooseFront: false, maxLoad: 40 },
    { name: "10.114 thẳng 85° H120", kind: "straight", height: 120, tipAngle: 85, tipRadius: 1, width: 6, gooseDepth: 55, gooseFront: false, maxLoad: 50 },
    { name: "10.115 cổ ngỗng 85° H120", kind: "goose", height: 120, tipAngle: 85, tipRadius: 1, width: 18, gooseDepth: 25, gooseFront: false, maxLoad: 50 },
    { name: "10.116 cổ ngỗng 85° H105", kind: "goose", height: 105, tipAngle: 85, tipRadius: 0.8, width: 18, gooseDepth: 35.5, gooseFront: false, maxLoad: 60 },
    { name: "10.117 cổ ngỗng 85° H105", kind: "goose", height: 105, tipAngle: 85, tipRadius: 1, width: 20, gooseDepth: 38.5, gooseFront: false, maxLoad: 45 },
  ];
  // biên dạng dao theo catalog (đoạn thẳng + cung tròn theo kích thước trong catalog; mm, mũi dao ở gốc, y lên, x dương = phía cữ sau như hình catalog)
  const OUTLINES = {
    "10.109": [0, 0, 3.67, 4, -2.3, 13, -2.3, 95, 6.1, 104, 6.1, 120, -7.9, 120, -7.9, 149, -8.9, 150, -19.4, 150, -20.4, 149, -20.4, 133, -17.4, 132, -17.4, 125, -20.4, 124, -20.4, 120, -20.4, 22.2],
    "10.110": [0, 0, 3.67, 4, -1.2, 13.5, -1.2, 94.5, 6.7, 102.5, 6.7, 120, -7.1, 120, -7.1, 149, -8.1, 150, -18.6, 150, -19.6, 149, -19.6, 133, -16.6, 132, -16.6, 125, -19.6, 124, -19.6, 120, -19.6, 104.5, -13, 98, -13, 14.2],
    "10.111": [0, 0, 3.67, 4, 3.2, 7, 3.2, 91, 6.3, 94.5, 6.3, 120, -7.4, 120, -7.4, 149, -8.4, 150, -18.9, 150, -19.9, 149, -19.9, 133, -16.9, 132, -16.9, 125, -19.9, 124, -19.9, 120, -19.9, 109, -4.8, 91.7, -4.8, 5.2],
    "10.114": [0, 0, 2.5, 2.7, 2.5, 88.5, 6.6, 95.7, 6.6, 120, -7.4, 120, -7.4, 149, -8.4, 150, -18.9, 150, -19.9, 149, -19.9, 133, -16.9, 132, -16.9, 125, -19.9, 124, -19.9, 120, -19.9, 111, -2.4, 89.8, -2.4, 2.6],
    "10.112": [0, 0, 5.5, 6, 2.18, 13.95, -0.04, 15.98, -2.11, 18.17, -4, 20.5, -5.72, 22.98, -7.24, 25.57, -8.56, 28.28, -9.68, 31.07, -10.58, 33.94, -11.27, 36.87, -11.73, 39.85, -11.97, 42.85, -11.98, 45.86, -11.76, 48.86, -11.32, 51.84, -10.66, 54.77, -9.78, 57.65, -8.68, 60.45, -7.38, 63.17, -5.87, 65.77, -4.18, 68.26, -2.3, 70.61, -0.25, 72.82, 1.96, 74.86, 4.31, 76.73, 6.8, 78.42, 6.7, 78.5, 6.7, 90, -7.6, 90, -7.6, 119, -8.6, 120, -19.1, 120, -20.1, 119, -20.1, 103, -17.1, 102, -17.1, 95, -20.1, 94, -20.1, 90, -34, 90, -43, 81, -43, 47.5, -41, 45, -4.58, 5],
    "10.113": [0, 0, 5.04, 5.5, -8.9, 25.4, -7.89, 25.98, -9.22, 28.69, -10.35, 31.5, -11.26, 34.38, -11.96, 37.33, -12.42, 40.32, -12.67, 43.33, -12.68, 46.36, -12.46, 49.38, -12.02, 52.37, -11.35, 55.32, -10.46, 58.21, -9.35, 61.03, -8.03, 63.75, -6.51, 66.37, -4.8, 68.86, -2.91, 71.22, -0.84, 73.43, 1.39, 75.48, 3.77, 77.35, 6.28, 79.03, 6, 88.5, 6, 90, -8.1, 90, -8.1, 119, -9.1, 120, -19.6, 120, -20.6, 119, -20.6, 103, -17.6, 102, -17.6, 95, -20.6, 94, -20.6, 90, -34.3, 90, -43.9, 80.4, -43.9, 48.3, -38.4, 40.1, -4.58, 5],
    "10.115": [0, 0, 5.04, 5.5, 5, 8.7, 3.54, 10.43, 1.56, 12.75, -0.31, 15.14, -2.07, 17.62, -3.73, 20.17, -5.27, 22.79, -6.7, 25.47, -8.01, 28.21, -9.2, 31.01, -10.26, 33.85, -11.2, 36.74, -12.02, 39.67, -12.71, 42.63, -13.27, 45.62, -13.7, 48.63, -14, 51.65, -14.16, 54.69, -14.2, 57.73, -14.1, 60.76, -13.87, 63.79, -13.51, 66.81, -13.02, 69.81, -12.4, 72.79, -11.65, 75.73, -10.77, 78.64, -9.77, 81.51, -8.64, 84.33, -7.4, 87.11, -6.03, 89.82, -4.55, 92.47, -2.95, 95.06, -1.24, 97.57, 0.57, 100.01, 2.49, 102.37, 7, 108, 7, 120, -7, 120, -7, 149, -8, 150, -18.5, 150, -19.5, 149, -19.5, 133, -16.5, 132, -16.5, 125, -19.5, 124, -19.5, 120, -33.3, 120, -42.5, 109, -42.5, 48, -4.58, 5],
    "10.116": [0, 0, 5.5, 6, 5.1, 8.9, -27.81, 63.27, -28.5, 64.72, -28.96, 66.27, -29.15, 67.86, -29.1, 69.47, -28.78, 71.04, -28.22, 72.55, -27.42, 73.94, -26.41, 75.19, -25.21, 76.27, -23.85, 77.13, 6.9, 94.3, 6.9, 105, -7.2, 105, -7.2, 134, -8.2, 135, -18.7, 135, -19.7, 134, -19.7, 118, -16.7, 117, -16.7, 110, -19.7, 109, -19.7, 105, -21.9, 105, -43.2, 105, -52.5, 95.6, -52.5, 60, -4.58, 5],
    "10.117": [0, 0, 5.5, 6, 25.8, 27.5, 40, 42.5, 40, 95, 30, 105, -7.1, 105, -7.1, 134, -8.1, 135, -18.6, 135, -19.6, 134, -19.6, 118, -16.6, 117, -16.6, 110, -19.6, 109, -19.6, 105, -19.6, 89.6, 9.48, 72.97, 12.11, 71.17, 14.42, 68.99, 16.35, 66.46, 17.86, 63.67, 18.91, 60.66, 19.46, 57.53, 19.52, 54.36, 19.07, 51.21, 18.12, 48.17, 16.71, 45.32, -6.2, 7.1, -3.67, 4],
  };
  // dao cổ ngỗng chưa có hình catalog rõ: mượn dáng dao 10.1xx cùng kiểu, co giãn theo bề rộng / chiều cao (gần đúng)
  OUTLINES["115A"] = [0, 0, 5.5, 6.25, 2.18, 14.53, -0.04, 16.65, -2.11, 18.93, -4, 21.35, -5.72, 23.94, -7.22, 26.64, -8.49, 29.46, -9.54, 32.36, -10.37, 35.35, -10.98, 38.41, -11.36, 41.51, -11.52, 44.64, -11.45, 47.77, -11.17, 50.9, -10.69, 54, -10, 57.05, -9.12, 60.05, -8.04, 62.97, -6.8, 65.8, -5.38, 68.51, -3.81, 71.1, -2.08, 73.55, -0.23, 75.85, 1.77, 77.98, 3.89, 79.93, 6.14, 81.69, 6.05, 81.77, 6.05, 93.75, -6.87, 93.75, -6.87, 123.96, -7.77, 125, -17.26, 125, -18.16, 123.96, -18.16, 107.29, -15.45, 106.25, -15.45, 98.96, -18.16, 97.92, -18.16, 93.75, -30.72, 93.75, -38.86, 84.38, -40.97, 49.48, -39.27, 46.88, -4.58, 5.21];
  OUTLINES["115B-1"] = [0, 0, 5.5, 6.67, 5.1, 9.89, -28.06, 70.3, -28.77, 71.91, -29.24, 73.63, -29.44, 75.4, -29.39, 77.19, -29.07, 78.93, -28.51, 80.61, -27.7, 82.16, -26.68, 83.54, -25.46, 84.74, -24.09, 85.7, 6.97, 104.78, 6.97, 116.67, -7.27, 116.67, -7.27, 148.89, -8.28, 150, -18.89, 150, -19.9, 148.89, -19.9, 131.11, -16.87, 130, -16.87, 122.22, -19.9, 121.11, -19.9, 116.67, -22.12, 116.67, -43.64, 116.67, -53.03, 106.22, -52.94, 66.67, -4.58, 5.56];
  OUTLINES["115B-2"] = [0, 0, 5.5, 6.67, 5.1, 9.89, -28.06, 70.3, -28.77, 71.91, -29.24, 73.63, -29.44, 75.4, -29.39, 77.19, -29.07, 78.93, -28.51, 80.61, -27.7, 82.16, -26.68, 83.54, -25.46, 84.74, -24.09, 85.7, 6.97, 104.78, 6.97, 116.67, -7.27, 116.67, -7.27, 148.89, -8.28, 150, -18.89, 150, -19.9, 148.89, -19.9, 131.11, -16.87, 130, -16.87, 122.22, -19.9, 121.11, -19.9, 116.67, -22.12, 116.67, -43.64, 116.67, -53.03, 106.22, -52.94, 66.67, -4.58, 5.56];
  OUTLINES["115B-3"] = [0, 0, 5.5, 6.67, 5.1, 9.89, -32.31, 70.3, -33.27, 71.91, -33.99, 73.63, -34.35, 75.4, -34.29, 77.19, -33.92, 78.93, -33.26, 80.61, -32.31, 82.16, -31.12, 83.54, -29.71, 84.74, -28.11, 85.7, 8.13, 104.78, 8.13, 116.67, -8.48, 116.67, -8.48, 148.89, -9.66, 150, -22.04, 150, -23.22, 148.89, -23.22, 131.11, -19.68, 130, -19.68, 122.22, -23.22, 121.11, -23.22, 116.67, -25.81, 116.67, -50.91, 116.67, -61.87, 106.22, -60.31, 66.67, -4.58, 5.56];
  OUTLINES["115C-1"] = [0, 0, 5.04, 6.6, 5, 10.44, 3.54, 12.52, 1.56, 15.3, -0.31, 18.17, -2.07, 21.14, -3.73, 24.2, -5.32, 27.35, -6.86, 30.56, -8.31, 33.85, -9.68, 37.21, -10.94, 40.62, -12.11, 44.09, -13.17, 47.6, -14.12, 51.16, -14.94, 54.74, -15.64, 58.36, -16.2, 61.98, -16.6, 65.63, -16.87, 69.28, -16.97, 72.91, -16.81, 76.55, -16.38, 80.17, -15.78, 83.77, -15.03, 87.35, -14.12, 90.88, -13.05, 94.37, -11.84, 97.81, -10.47, 101.2, -8.97, 104.53, -7.31, 107.78, -5.52, 110.96, -3.58, 114.07, -1.5, 117.08, 0.69, 120.01, 3.02, 122.84, 8.48, 129.6, 8.48, 144, -8.48, 144, -8.48, 178.8, -9.7, 180, -22.42, 180, -23.64, 178.8, -23.64, 159.6, -20, 158.4, -20, 150, -23.64, 148.8, -23.64, 144, -40.36, 144, -51.52, 130.8, -48.38, 57.6, -4.58, 6];
  OUTLINES["115C-2"] = [0, 0, 5.04, 6.6, 5, 10.44, 3.54, 12.52, 1.56, 15.3, -0.31, 18.17, -2.07, 21.14, -3.73, 24.2, -5.45, 27.35, -7.23, 30.56, -9.03, 33.85, -10.81, 37.21, -12.56, 40.62, -14.27, 44.09, -15.92, 47.6, -17.48, 51.16, -18.93, 54.74, -20.25, 58.36, -21.43, 61.98, -22.41, 65.63, -23.22, 69.28, -23.79, 72.91, -23.82, 76.55, -23.2, 80.17, -22.36, 83.77, -21.29, 87.35, -20.01, 90.88, -18.49, 94.37, -16.78, 97.81, -14.84, 101.2, -12.71, 104.53, -10.35, 107.78, -7.81, 110.96, -5.07, 114.07, -2.13, 117.08, 0.98, 120.01, 4.28, 122.84, 12.02, 129.6, 12.02, 144, -12.02, 144, -12.02, 178.8, -13.74, 180, -31.77, 180, -33.48, 178.8, -33.48, 159.6, -28.33, 158.4, -28.33, 150, -33.48, 148.8, -33.48, 144, -57.18, 144, -72.98, 130.8, -62.37, 57.6, -4.58, 6];
  OUTLINES["Dao cổ ngỗng 88° H120"] = [0, 0, 5.5, 6.67, 5.1, 9.89, -28.06, 70.3, -28.77, 71.91, -29.24, 73.63, -29.44, 75.4, -29.39, 77.19, -29.07, 78.93, -28.51, 80.61, -27.7, 82.16, -26.68, 83.54, -25.46, 84.74, -24.09, 85.7, 6.97, 104.78, 6.97, 116.67, -7.27, 116.67, -7.27, 148.89, -8.28, 150, -18.89, 150, -19.9, 148.89, -19.9, 131.11, -16.87, 130, -16.87, 122.22, -19.9, 121.11, -19.9, 116.67, -22.12, 116.67, -43.64, 116.67, -53.03, 106.22, -52.94, 66.67, -4.58, 5.56];
  for (const P of PUNCHES) { const k = OUTLINES[P.name] ? P.name : P.name.split(" ")[0]; if (OUTLINES[k]) P.outline = OUTLINES[k]; }
  const DIES = [
    { name: "Cối V8 88°", v: 8, angle: 88, shoulderRadius: 1, height: 60, width: 60, maxLoad: 60 },
    { name: "Cối V12 88°", v: 12, angle: 88, shoulderRadius: 1.5, height: 60, width: 60, maxLoad: 100 },
    { name: "Cối V16 88°", v: 16, angle: 88, shoulderRadius: 2, height: 60, width: 60, maxLoad: 100 },
    { name: "Cối V25 88°", v: 25, angle: 88, shoulderRadius: 3, height: 60, width: 70, maxLoad: 120 },
    { name: "Cối V35 85°", v: 35, angle: 85, shoulderRadius: 4, height: 60, width: 80, maxLoad: 150 },
    // cối 4 mặt MV95 (khối 95×95, 9 rãnh V 86°: lật khối để dùng rãnh khác)
    { name: "MV95 V6 86°", v: 6, angle: 86, shoulderRadius: 0.5, height: 95, width: 95, maxLoad: 40 },
    { name: "MV95 V8 86°", v: 8, angle: 86, shoulderRadius: 0.6, height: 95, width: 95, maxLoad: 50 },
    { name: "MV95 V12 86°", v: 12, angle: 86, shoulderRadius: 1, height: 95, width: 95, maxLoad: 70 },
    { name: "MV95 V16 86°", v: 16, angle: 86, shoulderRadius: 1.2, height: 95, width: 95, maxLoad: 80 },
    { name: "MV95 V20 86°", v: 20, angle: 86, shoulderRadius: 1.5, height: 95, width: 95, maxLoad: 100 },
    { name: "MV95 V24 86°", v: 24, angle: 86, shoulderRadius: 2, height: 95, width: 95, maxLoad: 100 },
    { name: "MV95 V36 86°", v: 36, angle: 86, shoulderRadius: 3, height: 95, width: 95, maxLoad: 120 },
    { name: "MV95 V48 86°", v: 48, angle: 86, shoulderRadius: 4, height: 95, width: 95, maxLoad: 150 },
    { name: "MV95 V64 86°", v: 64, angle: 86, shoulderRadius: 5, height: 95, width: 95, maxLoad: 150 },
  ];
  // đa giác đơn (có thể lõm) → các khối lồi: cắt tai thành tam giác rồi gộp lại (Hertel–Mehlhorn)
  function decompose(pts) {
    let p = pts.slice(); let A = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; A += a.x * b.y - b.x * a.y; }
    if (A < 0) p.reverse();
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const idx = p.map((_, i) => i), tris = [];
    while (idx.length > 3) {
      const n = idx.length; let cut = -1;
      for (let k = 0; k < n && cut < 0; k++) {
        const ia = idx[(k + n - 1) % n], ib = idx[k], ic = idx[(k + 1) % n], a = p[ia], b = p[ib], c = p[ic];
        if (cr(a, b, c) <= 1e-9) continue;
        let inside = false;
        for (const j of idx) { if (j === ia || j === ib || j === ic) continue; const q = p[j]; if (cr(a, b, q) > 1e-9 && cr(b, c, q) > 1e-9 && cr(c, a, q) > 1e-9) { inside = true; break; } }
        if (!inside) { tris.push([ia, ib, ic]); cut = k; }
      }
      if (cut < 0) { let k = 0; for (let m = 0; m < n; m++) if (Math.abs(cr(p[idx[(m + n - 1) % n]], p[idx[m]], p[idx[(m + 1) % n]])) < 1e-6) { k = m; break; } idx.splice(k, 1); continue; }
      idx.splice(cut, 1);
    }
    if (idx.length === 3) tris.push(idx.slice());
    const polys = tris.filter(t => cr(p[t[0]], p[t[1]], p[t[2]]) > 1e-9);
    const isConvex = q => { for (let i = 0; i < q.length; i++) if (cr(p[q[i]], p[q[(i + 1) % q.length]], p[q[(i + 2) % q.length]]) < -1e-9) return false; return true; };
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = 0; i < polys.length && !merged; i++) for (let j = i + 1; j < polys.length && !merged; j++) {
        const a = polys[i], b = polys[j];
        for (let k = 0; k < a.length && !merged; k++) {
          const u = a[k], v = a[(k + 1) % a.length], m = b.findIndex((x, t) => x === v && b[(t + 1) % b.length] === u);
          if (m < 0) continue;
          const ar = a.slice(k + 1).concat(a.slice(0, k + 1)), br = b.slice(m + 1).concat(b.slice(0, m + 1));
          const q = ar.concat(br.slice(1, -1));
          if (isConvex(q)) { polys[i] = q; polys.splice(j, 1); merged = true; }
        }
      }
    }
    return polys.map(q => q.map(i => p[i]));
  }
  function outlinePts(P) {
    const o = P.outline, s = P.gooseFront ? -1 : 1, r = [];
    for (let i = 0; i < o.length; i += 2) r.push(v2(s * o[i], o[i + 1]));
    return r;
  }
  // cối 4 mặt MV95: biên dạng khối chữ X theo bản vẽ, xoay cho rãnh đang dùng lên trên (tâm rãnh ở gốc)
  const DIE_OUTLINES = {
    "MV95 V6 86°": [-86, 0, -80, 0, -76, -4.29, -72, 0, -62.5, 0, -40, -24.13, -40, -27.13, -37, -27.13, -37, -24.13, -14.5, 0, -3, 0, 0, -3.22, 3, 0, 9, 0, 9, -12, -2.32, -22.56, -5.32, -22.56, -5.32, -25.44, -2.32, -25.44, 9, -36, 9, -41, -8.69, -57.5, -11.69, -57.5, -11.69, -60.5, -8.69, -60.5, 9, -77, 9, -95, 1, -95, -6.04, -87.45, -6.04, -84.45, -7.96, -84.45, -7.96, -87.45, -15, -95, -28.5, -95, -37.3, -85.56, -37.3, -82.56, -39.7, -82.56, -39.7, -85.56, -48.5, -95, -60, -95, -65.28, -89.34, -65.28, -86.34, -66.72, -86.34, -66.72, -89.34, -72, -95, -86, -95, -86, -79.5, -53.29, -49, -50.29, -49, -50.29, -46, -53.29, -46, -86, -15.5],
    "MV95 V8 86°": [-10, 0, -4, 0, 0, -4.29, 4, 0, 13.5, 0, 36, -24.13, 36, -27.13, 39, -27.13, 39, -24.13, 61.5, 0, 73, 0, 76, -3.22, 79, 0, 85, 0, 85, -12, 73.68, -22.56, 70.68, -22.56, 70.68, -25.44, 73.68, -25.44, 85, -36, 85, -41, 67.31, -57.5, 64.31, -57.5, 64.31, -60.5, 67.31, -60.5, 85, -77, 85, -95, 77, -95, 69.96, -87.45, 69.96, -84.45, 68.04, -84.45, 68.04, -87.45, 61, -95, 47.5, -95, 38.7, -85.56, 38.7, -82.56, 36.3, -82.56, 36.3, -85.56, 27.5, -95, 16, -95, 10.72, -89.34, 10.72, -86.34, 9.28, -86.34, 9.28, -89.34, 4, -95, -10, -95, -10, -79.5, 22.71, -49, 25.71, -49, 25.71, -46, 22.71, -46, -10, -15.5],
    "MV95 V12 86°": [20, -95, 14, -95, 10, -90.71, 6, -95, -3.5, -95, -26, -70.87, -26, -67.87, -29, -67.87, -29, -70.87, -51.5, -95, -63, -95, -66, -91.78, -69, -95, -75, -95, -75, -83, -63.68, -72.44, -60.68, -72.44, -60.68, -69.56, -63.68, -69.56, -75, -59, -75, -54, -57.31, -37.5, -54.31, -37.5, -54.31, -34.5, -57.31, -34.5, -75, -18, -75, -0, -67, 0, -59.96, -7.55, -59.96, -10.55, -58.04, -10.55, -58.04, -7.55, -51, 0, -37.5, 0, -28.7, -9.44, -28.7, -12.44, -26.3, -12.44, -26.3, -9.44, -17.5, 0, -6, 0, -0.72, -5.66, -0.72, -8.66, 0.72, -8.66, 0.72, -5.66, 6, 0, 20, 0, 20, -15.5, -12.71, -46, -15.71, -46, -15.71, -49, -12.71, -49, 20, -79.5],
    "MV95 V16 86°": [79, -95, 73, -95, 69, -90.71, 65, -95, 55.5, -95, 33, -70.87, 33, -67.87, 30, -67.87, 30, -70.87, 7.5, -95, -4, -95, -7, -91.78, -10, -95, -16, -95, -16, -83, -4.68, -72.44, -1.68, -72.44, -1.68, -69.56, -4.68, -69.56, -16, -59, -16, -54, 1.69, -37.5, 4.69, -37.5, 4.69, -34.5, 1.69, -34.5, -16, -18, -16, -0, -8, 0, -0.96, -7.55, -0.96, -10.55, 0.96, -10.55, 0.96, -7.55, 8, 0, 21.5, 0, 30.3, -9.44, 30.3, -12.44, 32.7, -12.44, 32.7, -9.44, 41.5, 0, 53, 0, 58.28, -5.66, 58.28, -8.66, 59.72, -8.66, 59.72, -5.66, 65, 0, 79, 0, 79, -15.5, 46.29, -46, 43.29, -46, 43.29, -49, 46.29, -49, 79, -79.5],
    "MV95 V20 86°": [47.5, -95, 41.5, -95, 37.5, -90.71, 33.5, -95, 24, -95, 1.5, -70.87, 1.5, -67.87, -1.5, -67.87, -1.5, -70.87, -24, -95, -35.5, -95, -38.5, -91.78, -41.5, -95, -47.5, -95, -47.5, -83, -36.18, -72.44, -33.18, -72.44, -33.18, -69.56, -36.18, -69.56, -47.5, -59, -47.5, -54, -29.81, -37.5, -26.81, -37.5, -26.81, -34.5, -29.81, -34.5, -47.5, -18, -47.5, -0, -39.5, 0, -32.46, -7.55, -32.46, -10.55, -30.54, -10.55, -30.54, -7.55, -23.5, 0, -10, 0, -1.2, -9.44, -1.2, -12.44, 1.2, -12.44, 1.2, -9.44, 10, 0, 21.5, 0, 26.78, -5.66, 26.78, -8.66, 28.22, -8.66, 28.22, -5.66, 33.5, 0, 47.5, 0, 47.5, -15.5, 14.79, -46, 11.79, -46, 11.79, -49, 14.79, -49, 47.5, -79.5],
    "MV95 V24 86°": [-24, -95, -24, -89, -19.71, -85, -24, -81, -24, -71.5, 0.13, -49, 3.13, -49, 3.13, -46, 0.13, -46, -24, -23.5, -24, -12, -20.78, -9, -24, -6, -24, 0, -12, 0, -1.44, -11.32, -1.44, -14.32, 1.44, -14.32, 1.44, -11.32, 12, 0, 17, 0, 33.5, -17.69, 33.5, -20.69, 36.5, -20.69, 36.5, -17.69, 53, 0, 71, 0, 71, -8, 63.45, -15.04, 60.45, -15.04, 60.45, -16.96, 63.45, -16.96, 71, -24, 71, -37.5, 61.56, -46.3, 58.56, -46.3, 58.56, -48.7, 61.56, -48.7, 71, -57.5, 71, -69, 65.34, -74.28, 62.34, -74.28, 62.34, -75.72, 65.34, -75.72, 71, -81, 71, -95, 55.5, -95, 25, -62.29, 25, -59.29, 22, -59.29, 22, -62.29, -8.5, -95],
    "MV95 V36 86°": [-59, -95, -59, -89, -54.71, -85, -59, -81, -59, -71.5, -34.87, -49, -31.87, -49, -31.87, -46, -34.87, -46, -59, -23.5, -59, -12, -55.78, -9, -59, -6, -59, 0, -47, 0, -36.44, -11.32, -36.44, -14.32, -33.56, -14.32, -33.56, -11.32, -23, 0, -18, 0, -1.5, -17.69, -1.5, -20.69, 1.5, -20.69, 1.5, -17.69, 18, 0, 36, 0, 36, -8, 28.45, -15.04, 25.45, -15.04, 25.45, -16.96, 28.45, -16.96, 36, -24, 36, -37.5, 26.56, -46.3, 23.56, -46.3, 23.56, -48.7, 26.56, -48.7, 36, -57.5, 36, -69, 30.34, -74.28, 27.34, -74.28, 27.34, -75.72, 30.34, -75.72, 36, -81, 36, -95, 20.5, -95, -10, -62.29, -10, -59.29, -13, -59.29, -13, -62.29, -43.5, -95],
    "MV95 V48 86°": [-47.5, 0, -41.5, 0, -37.5, -4.29, -33.5, 0, -24, 0, -1.5, -24.13, -1.5, -27.13, 1.5, -27.13, 1.5, -24.13, 24, 0, 35.5, 0, 38.5, -3.22, 41.5, 0, 47.5, 0, 47.5, -12, 36.18, -22.56, 33.18, -22.56, 33.18, -25.44, 36.18, -25.44, 47.5, -36, 47.5, -41, 29.81, -57.5, 26.81, -57.5, 26.81, -60.5, 29.81, -60.5, 47.5, -77, 47.5, -95, 39.5, -95, 32.46, -87.45, 32.46, -84.45, 30.54, -84.45, 30.54, -87.45, 23.5, -95, 10, -95, 1.2, -85.56, 1.2, -82.56, -1.2, -82.56, -1.2, -85.56, -10, -95, -21.5, -95, -26.78, -89.34, -26.78, -86.34, -28.22, -86.34, -28.22, -89.34, -33.5, -95, -47.5, -95, -47.5, -79.5, -14.79, -49, -11.79, -49, -11.79, -46, -14.79, -46, -47.5, -15.5],
    "MV95 V64 86°": [47.5, 0, 47.5, -6, 43.21, -10, 47.5, -14, 47.5, -23.5, 23.37, -46, 20.37, -46, 20.37, -49, 23.37, -49, 47.5, -71.5, 47.5, -83, 44.28, -86, 47.5, -89, 47.5, -95, 35.5, -95, 24.94, -83.68, 24.94, -80.68, 22.06, -80.68, 22.06, -83.68, 11.5, -95, 6.5, -95, -10, -77.31, -10, -74.31, -13, -74.31, -13, -77.31, -29.5, -95, -47.5, -95, -47.5, -87, -39.95, -79.96, -36.95, -79.96, -36.95, -78.04, -39.95, -78.04, -47.5, -71, -47.5, -57.5, -38.06, -48.7, -35.06, -48.7, -35.06, -46.3, -38.06, -46.3, -47.5, -37.5, -47.5, -26, -41.84, -20.72, -38.84, -20.72, -38.84, -19.28, -41.84, -19.28, -47.5, -14, -47.5, 0, -32, 0, -1.5, -32.71, -1.5, -35.71, 1.5, -35.71, 1.5, -32.71, 32, 0],
  };
  for (const D of DIES) if (DIE_OUTLINES[D.name]) D.outline = DIE_OUTLINES[D.name];
  function punchPieces(P, tip) {
    if (P.outline) {
      const key = P.gooseFront ? "f" : "b";
      if (!P._pc || P._pcKey !== key) {
        // va chạm: phần mũi (dưới 8 mm) dùng tam giác mũi chuẩn theo góc dao, phần trên dùng biên dạng thật
        // (ảnh catalog không đủ nét cho góc mũi: dưới 30 mm ép biên dạng vào trong góc mũi dao)
        const tg = Math.tan(rad(Math.max(10, P.tipAngle)) / 2), yc = 8, t = yc * tg, up = [];
        const src = outlinePts(P).map(v => v.y < 30 ? v2(Math.max(-v.y * tg, Math.min(v.y * tg, v.x)), v.y) : v);
        for (let i = 0; i < src.length; i++) {
          const a = src[i], b = src[(i + 1) % src.length];
          if (a.y >= yc) up.push(a);
          if ((a.y >= yc) !== (b.y >= yc)) up.push(v2(a.x + (b.x - a.x) * (yc - a.y) / (b.y - a.y), yc));
        }
        P._pcKey = key; P._pc = decompose(up).concat([[v2(0, 0), v2(t, yc), v2(-t, yc)]]);
      }
      return P._pc.map(q => { const y0 = Math.min(...q.map(v => v.y)); return convex(q.map(v => v2(v.x + tip.x, v.y + tip.y)), y0 < 4 ? "mũi dao" : P.kind === "goose" ? "dao cổ ngỗng" : "thân dao"); });
    }
    const r = [], w = P.width / 2;
    let ht = w / Math.tan(rad(Math.max(10, P.tipAngle)) / 2); ht = Math.min(ht, P.height * 0.6);
    r.push(convex([tip, add(tip, v2(w, ht)), add(tip, v2(-w, ht))], "mũi dao"));
    if (P.kind !== "goose" || P.gooseDepth <= 1) { r.push(rect(tip.x - w, tip.y + ht, tip.x + w, tip.y + P.height, "thân dao")); return r; }
    const s = P.gooseFront ? 1 : -1, neckW = Math.max(12, P.width * 0.7), arm = Math.max(15, (P.height - ht) * 0.22);
    const outer = s * (w + P.gooseDepth), inner = outer - s * neckW, x0 = Math.min(-s * w, outer), x1 = Math.max(-s * w, outer);
    r.push(rect(x0 + tip.x, tip.y + ht, x1 + tip.x, tip.y + ht + arm, "dao cổ ngỗng"));
    r.push(rect(Math.min(outer, inner) + tip.x, tip.y + ht + arm, Math.max(outer, inner) + tip.x, tip.y + P.height - arm, "cổ dao"));
    r.push(rect(x0 + tip.x, tip.y + P.height - arm, x1 + tip.x, tip.y + P.height, "dao cổ ngỗng"));
    return r;
  }
  const grooveDepth = D => Math.min(D.height * 0.8, D.v / 2 / Math.tan(rad(Math.max(20, D.angle)) / 2));
  function diePieces(D) {
    if (D.outline) {
      if (!D._pc) { const o = []; for (let i = 0; i < D.outline.length; i += 2) o.push(v2(D.outline[i], D.outline[i + 1])); D._pc = decompose(o).map(q => convex(q, "cối")); }
      return D._pc;
    }
    const w = D.width / 2, v = D.v / 2, h = grooveDepth(D);
    return [convex([v2(-w, -D.height), v2(0, -D.height), v2(0, -h), v2(-v, 0), v2(-w, 0)], "cối"),
            convex([v2(0, -D.height), v2(w, -D.height), v2(w, 0), v2(v, 0), v2(0, -h)], "cối")];
  }
  function defaultMachine() {
    return {
      name: "Máy chấn CNC", tableLength: 2500, maxTonnage: 100, columnDistance: 2150, throatDepth: 350, tableHeight: 900,
      xMin: 5, xMax: 600, rMin: -20, rMax: 150, yMax: 200, yMin: -30,
      clampHeight: 70, clampWidth: 90, ramWidth: 70, ramHeight: 500, bedWidth: 70, bedHeight: 500, fingerHeight: 20, fingerDepth: 50, fingerStepHeight: 10, fingerStepDepth: 22, fingerSupportX: 200, fingerHinge: true,
      hydraulic: true, outDown: 1, outSlow: 0, outUp: 2, inTop: 2, inMid: 3, inBottom: 4, pressTime: 1.5, switchTimeout: 15,
      openGap: 60, muteGap: 5, fastSpeed: 6000, pressSpeed: 600, returnSpeed: 6000, gaugeSpeed: 8000, dwell: 0.3, pedalInput: 1, xRetract: 0, y2Offset: 0,
      materials: MATERIALS, punches: PUNCHES, dies: DIES,
    };
  }
  function framePieces(M, P, D, tipY) {
    const top = tipY + P.height;
    return [rect(-M.clampWidth / 2, top, M.clampWidth / 2, top + M.clampHeight, "bộ kẹp dao"),
            rect(-M.ramWidth / 2, top + M.clampHeight, M.ramWidth / 2, top + M.clampHeight + M.ramHeight, "dầm trên"),
            rect(-M.bedWidth / 2, -D.height - M.bedHeight, M.bedWidth / 2, -D.height, "dầm dưới")];
  }
  // ngón cữ: mặt tì bậc dưới tại x, chân mặt tì cao r; ngón 2 bậc có bậc trên lùi sau fingerStepDepth
  function finger(M, x, r) {
    const sh = clamp(M.fingerStepHeight || 0, 0, M.fingerHeight), sd = clamp(M.fingerStepDepth || 0, 0, M.fingerDepth - 1);
    if (sh <= 0 || sd <= 0) return [rect(x, r, x + M.fingerDepth, r + M.fingerHeight, "ngón cữ sau")];
    // ngón dạng tấm 2 bậc: bậc dưới r..r+sh suốt chiều dài, bậc trên lùi sau sd
    return [rect(x, r, x + M.fingerDepth, r + sh, "ngón cữ sau"), rect(x + sd, r + sh, x + M.fingerDepth, r + M.fingerHeight, "ngón cữ sau")];
  }

  // ---------------------------------------------------------------- chi tiết
  const deviation = b => 180 - clamp(b.angle, 1, 180);
  const sign = b => (b.up ? 1 : -1);
  const bend = (angle = 90, up = true, extra) => Object.assign({ angle, up, radius: 0, arcRadius: 0, hits: 0 }, extra || {});
  function part(name, flanges, bends, extra) {
    return Object.assign({ name, thickness: 2, width: 1000, material: MATERIALS[0].name, punch: PUNCHES[0].name, die: DIES[1].name,
      innerRadius: 0, dims: "outside", deduction: "k", deduction90: 0, flanges, bends }, extra || {});
  }
  const TEMPLATES = {
    L: () => part("Chữ L", [50, 50], [bend()]),
    U: () => part("Chữ U", [40, 100, 40], [bend(), bend()]),
    Z: () => part("Chữ Z", [40, 60, 40], [bend(90, true), bend(90, false)]),
    C: () => part("Chữ C (có mép)", [15, 40, 100, 40, 15], [bend(), bend(), bend(), bend()]),
    Hat: () => part("Mũ (omega)", [25, 40, 60, 40, 25], [bend(90, false), bend(), bend(), bend(90, false)]),
    Arc: () => part("Cung R100", [150, 150], [bend(90, true, { arcRadius: 100 })]),
  };
  function autoHits(dev, arcLen, v) {
    const byAngle = Math.ceil(dev / 8), byPitch = v > 0 ? Math.floor(arcLen / (0.6 * v)) : byAngle;
    return Math.max(2, Math.min(byAngle, Math.max(2, byPitch)));
  }
  function expanded(P, dieV, k) {
    const r = Object.assign({}, P, { flanges: [], bends: [] }), fsrc = [];
    let carry = 0;
    for (let i = 0; i < P.flanges.length; i++) {
      const len = P.flanges[i] + carry; carry = 0;
      if (i >= P.bends.length) { r.flanges.push(len); fsrc.push(i); break; }
      const b = P.bends[i];
      if (!(b.arcRadius > 0)) { r.flanges.push(len); fsrc.push(i); r.bends.push(Object.assign({}, b, { source: i, bumpIndex: 0, bumpCount: 1 })); continue; }
      const dv = deviation(b), th = rad(dv), ro = P.dims === "outside" ? b.arcRadius + P.thickness : b.arcRadius;
      const arcLen = th * (b.arcRadius + k * P.thickness), n = b.hits > 1 ? b.hits : autoHits(dv, arcLen, dieV);
      const big = ro * Math.tan(Math.min(th, rad(170)) / 2), small = ro * Math.tan(th / (2 * n));
      r.flanges.push(len - big + small); fsrc.push(i);
      for (let q = 0; q < n; q++) {
        r.bends.push({ angle: 180 - dv / n, up: b.up, radius: b.radius, arcRadius: 0, hits: 0, source: i, bumpIndex: q, bumpCount: n });
        if (q < n - 1) { r.flanges.push(2 * small); fsrc.push(-1); }
      }
      carry = -big + small;
    }
    r.flangeSource = fsrc;
    return r;
  }
  const isBump = b => (b.bumpCount || 1) > 1;
  function validate(P) {
    const e = [];
    if (!(P.thickness > 0)) e.push("Độ dày tôn phải > 0");
    if (!(P.width > 0)) e.push("Chiều dài chấn phải > 0");
    if (P.flanges.length !== P.bends.length + 1) e.push("Số cạnh phải bằng số đường chấn + 1");
    P.flanges.forEach((f, i) => { if (!(f > 0)) e.push(`Cạnh ${i + 1}: chiều dài phải > 0`); });
    P.bends.forEach((b, i) => { if (b.angle < 20 || b.angle >= 180) e.push(`Đường chấn ${i + 1}: góc phải từ 20° tới dưới 180°`); });
    return e;
  }

  // ---------------------------------------------------------------- tính phôi
  const recommendedV = t => (t <= 3 ? 8 * t : t <= 8 ? 9 * t : t <= 12 ? 10 * t : 12 * t);
  const tonnage = (rm, t, len, v) => (v <= 0 ? 0 : 1.42 * rm * t * t * (len / 1000) / v / 9.81);
  function minFlange(D, dev) { const b = rad(Math.min(80, dev / 2)); return D.v / 2 / Math.cos(b) + D.shoulderRadius; }
  function tipY(D, pr, t, dev) {
    const b = rad(clamp(dev, 0, 170)) / 2, w = D.v / 2, rd = D.shoulderRadius;
    return (-w * Math.sin(b) + rd * (1 - Math.cos(b)) + t + pr) / Math.cos(b) - pr;
  }
  function deviationAt(D, pr, t, y) { let lo = 0, hi = 170; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (tipY(D, pr, t, m) > y) lo = m; else hi = m; } return (lo + hi) / 2; }
  const find = (list, name) => list.find(x => x.name === name) || list[0];

  function layout(drawing, M) {
    const mat = find(M.materials, drawing.material), pun = find(M.punches, drawing.punch), die = find(M.dies, drawing.die);
    const P = expanded(drawing, die.v, mat.k), n = P.bends.length, T = P.thickness;
    const L = { drawing, part: P, material: mat, punch: pun, die, T, radius: [], arcLength: [], straight: [], bendLines: [], warnings: [] };
    let auto = Math.max(pun.tipRadius, die.v * mat.radiusFactor); if (P.innerRadius > 0) auto = P.innerRadius;
    const sb = [];
    for (let j = 0; j < n; j++) {
      const b = P.bends[j], r = b.radius > 0 ? b.radius : auto, th = rad(deviation(b));
      L.radius[j] = r; L.arcLength[j] = th * (r + mat.k * T);
      sb[j] = (P.dims === "outside" ? r + T : r) * Math.tan(Math.min(th, rad(170)) / 2);
    }
    let pos = 0;
    for (let i = 0; i < P.flanges.length; i++) {
      let s = P.flanges[i] - (i > 0 ? sb[i - 1] : 0) - (i < n ? sb[i] : 0);
      if (s < 0) { const src = P.flangeSource ? P.flangeSource[i] : i; L.warnings.push(src >= 0 ? `Cạnh ${src + 1} quá ngắn so với bán kính chấn / cung (${drawing.flanges[src]} mm)` : "Cung chia quá nhiều nhát, bước giữa hai nhát quá ngắn"); s = 0; }
      L.straight[i] = s; pos += s;
      if (i < n) { L.bendLines[i] = pos + L.arcLength[i] / 2; pos += L.arcLength[i]; }
    }
    L.flatLength = pos;
    // trừ phôi nhập tay (giống "custom deduction" của bộ điều khiển): phôi = tổng cạnh ngoài − trừ × (góc lệch/90)
    if (drawing.deduction === "custom" && drawing.deduction90 > 0) {
      let s = drawing.flanges.reduce((a, b) => a + b, 0);
      drawing.bends.forEach(b => { s -= drawing.deduction90 * deviation(b) / 90; });
      L.flatLength = s;
    }
    L.tonnage = tonnage(mat.tensile, T, P.width, die.v);
    L.minFlange = j => minFlange(die, deviation(P.bends[j]));
    L.depthFor = j => { const dv = deviation(P.bends[j]); return tipY(die, pun.tipRadius, T, Math.min(170, dv + mat.springback * dv / 90)); };
    L.bendName = j => { const b = P.bends[j], src = b.source >= 0 ? b.source : j; return isBump(b) ? `${src + 1} (cung ${b.bumpIndex + 1}/${b.bumpCount})` : `${src + 1}`; };
    return L;
  }

  // ---------------------------------------------------------------- đặt tôn lên máy
  function walk(start, heading, prims, T) {
    const s = { mid: [], left: [], right: [], pieces: [] };
    let pos = start, h = heading;
    const emit = (p, hd) => { s.mid.push(p); const nr = left(dir(hd)); s.left.push(add(p, mul(nr, T / 2))); s.right.push(sub(p, mul(nr, T / 2))); };
    emit(pos, h);
    for (const q of prims) {
      if (q.len <= 1e-9) continue;
      const i0 = s.mid.length - 1;
      if (Math.abs(q.turn) < 1e-9) { pos = add(pos, mul(dir(h), q.len)); emit(pos, h); }
      else {
        const r = q.len / Math.abs(q.turn), k = Math.max(2, Math.ceil(Math.abs(q.turn) / rad(8))), dt = q.turn / k, sg = Math.sign(q.turn);
        const c = add(pos, mul(left(dir(h)), sg * r));
        for (let i = 1; i <= k; i++) { h += dt; pos = sub(c, mul(left(dir(h)), sg * r)); emit(pos, h); }
      }
      for (let i = i0; i < s.mid.length - 1; i++) s.pieces.push({ shape: convex([s.left[i], s.left[i + 1], s.right[i + 1], s.right[i]]), flange: q.flange, bend: q.bend });
    }
    return s;
  }
  const prim = (len, turn, flange, bendIdx) => ({ len, turn, flange, bend: bendIdx });

  function pose(L, done, active, backIsAfter, p, activeDev) {
    const P = L.part, n = P.bends.length, T = L.T, res = { mid: [], outline: [], pieces: [], topAtBend: T };
    if (n === 0) {
      const len = L.straight[0], w = walk(v2(-len / 2, T / 2), 0, [prim(len, 0, 0, -1)], T);
      res.mid = w.mid; res.pieces = w.pieces; res.outline = w.left.concat(w.right.slice().reverse()); return res;
    }
    const ba = P.bends[active], sa = sign(ba);
    const thA = rad(activeDev ?? deviation(ba)) * clamp(p, 0, 1), beta = thA / 2, sArc = L.arcLength[active];
    const rm = thA > 1e-6 ? sArc / thA : Infinity;
    const bendPrim = (j, sg) => (!done[j] ? prim(L.arcLength[j], 0, -1, j) : prim(L.arcLength[j], sg * sa * sign(P.bends[j]) * rad(deviation(P.bends[j])), -1, j));
    const after = [], before = [];
    for (let i = active + 1; i < P.flanges.length; i++) { after.push(prim(L.straight[i], 0, i, -1)); if (i < n) after.push(bendPrim(i, 0)); }
    for (let i = active; i >= 0; i--) { before.push(prim(L.straight[i], 0, i, -1)); if (i - 1 >= 0) before.push(bendPrim(i - 1, 0)); }
    let back = backIsAfter ? after : before, front = backIsAfter ? before : after;
    back = back.map(q => (q.turn === 0 && q.bend >= 0 && done[q.bend] ? bendPrim(q.bend, +1) : q));
    front = front.map(q => (q.turn === 0 && q.bend >= 0 && done[q.bend] ? bendPrim(q.bend, -1) : q));
    back.unshift(prim(sArc / 2, beta, -1, active)); front.unshift(prim(sArc / 2, -beta, -1, active));
    const w = L.die.v / 2, rd = L.die.shoulderRadius;
    const cb = -w * Math.sin(beta) + rd * (1 - Math.cos(beta)), yInt = (cb + T / 2) / Math.cos(beta);
    const yMid = rm === Infinity ? T / 2 : yInt + rm * (1 / Math.cos(beta) - 1);
    const start = v2(0, yMid); res.topAtBend = yMid + T / 2;
    const fr = walk(start, PI, front, T), bk = walk(start, 0, back, T);
    for (let i = fr.mid.length - 1; i >= 1; i--) res.mid.push(fr.mid[i]);
    res.mid.push(...bk.mid); res.pieces = fr.pieces.concat(bk.pieces);
    const top = [], bot = [];
    for (let i = fr.mid.length - 1; i >= 1; i--) { top.push(fr.right[i]); bot.push(fr.left[i]); }
    for (let i = 0; i < bk.mid.length; i++) { top.push(bk.left[i]); bot.push(bk.right[i]); }
    res.outline = top.concat(bot.reverse());
    return res;
  }
  function finished(L) {
    const P = L.part, prims = [];
    for (let i = 0; i < P.flanges.length; i++) {
      prims.push(prim(L.straight[i], 0, i, -1));
      if (i < P.bends.length) prims.push(prim(L.arcLength[i], sign(P.bends[i]) * rad(deviation(P.bends[i])), -1, i));
    }
    const w = walk(v2(0, 0), 0, prims, L.T);
    const res = { mid: w.mid, pieces: w.pieces, outline: w.left.concat(w.right.slice().reverse()), flangeSegs: [], bendPts: [] };
    const midOf = (c, start) => (start ? mul(add(c.p[0], c.p[3]), 0.5) : mul(add(c.p[1], c.p[2]), 0.5));
    for (let i = 0; i < P.flanges.length; i++) {
      const ps = w.pieces.filter(q => q.flange === i);
      res.flangeSegs.push(ps.length ? [midOf(ps[0].shape, true), midOf(ps[ps.length - 1].shape, false)] : null);
    }
    for (let j = 0; j < P.bends.length; j++) {
      const ps = w.pieces.filter(q => q.bend === j);
      if (!ps.length) { res.bendPts.push(res.flangeSegs[j] ? res.flangeSegs[j][1] : v2(0, 0)); continue; }
      const c = ps[ps.length >> 1].shape;
      res.bendPts.push(ps.length % 2 === 0 ? mul(add(c.p[0], c.p[3]), 0.5) : mul(add(add(c.p[0], c.p[1]), add(c.p[2], c.p[3])), 0.25));
    }
    return res;
  }

  // ---------------------------------------------------------------- kiểm tra & tìm thứ tự
  const SAMPLES = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  function planner(L, M) {
    const P = L.part, n = P.bends.length, cache = new Map();
    const isFlipped = (b, back) => sign(P.bends[b]) < 0; // đổi đầu tì cữ (xoay quanh trục đứng) không lật mặt
    const upper = y => punchPieces(L.punch, v2(0, y)).concat(framePieces(M, L.punch, L.die, y).slice(0, 2));
    const lower = () => diePieces(L.die).concat([framePieces(M, L.punch, L.die, 0)[2]]);
    function* hits(s, tools, tol) { for (const t of tools) for (const pc of s.pieces) if (overlap(pc.shape, t, tol)) yield [pc, t]; }
    function evaluate(done, step) {
      const a = step.bend, T = L.T;
      const res = { step, flipped: isFlipped(a, step.backIsAfter), x: 0, r: 0, y: 0, yOpen: 0, yMute: T + M.muteGap, tonnage: L.tonnage, problems: [], collisions: [] };
      if (done[a]) { res.problems.push("đường này đã chấn"); return finish(res); }
      res.y = L.depthFor(a) + (step.yAdjust || 0);
      if (res.tonnage > M.maxTonnage) res.problems.push(`lực ${res.tonnage.toFixed(1)} t vượt máy ${M.maxTonnage} t`);
      const perM = res.tonnage / Math.max(0.001, P.width / 1000);
      if (perM > Math.min(L.punch.maxLoad, L.die.maxLoad)) res.problems.push(`${perM.toFixed(1)} t/m vượt tải dao/cối`);
      if (res.y < M.yMin) res.problems.push(`Y ${res.y.toFixed(2)} thấp hơn giới hạn`);
      const mf = L.minFlange(a);
      if (P.flanges[a] < mf || P.flanges[a + 1] < mf) res.problems.push(`cạnh ngắn hơn ${mf.toFixed(1)} mm, cối V${L.die.v} quá rộng`);
      if (P.bends[a].angle < L.punch.tipAngle - 0.5) res.problems.push(`góc ${P.bends[a].angle}° nhỏ hơn góc mũi dao ${L.punch.tipAngle}°`);
      const s0 = pose(L, done, a, step.backIsAfter, 0);
      let maxX = -Infinity; for (const v of s0.outline) maxX = Math.max(maxX, v.x);
      const rear = s0.outline.filter(v => v.x >= maxX - 0.5);
      const ylo = Math.min(...rear.map(v => v.y)), yhi = Math.max(...rear.map(v => v.y));
      // ngón 2 bậc: phôi dài (X lớn), mép sau phẳng → mép tôn tì bậc trên, bậc dưới đỡ dưới mặt phôi
      const sh = M.fingerStepHeight || 0, sd = M.fingerStepDepth || 0;
      const sup = sh > 0 && sd > 0 && M.fingerSupportX > 0 && maxX - sd >= M.fingerSupportX && yhi - ylo <= T + 0.5
                  && ylo - sh >= M.rMin - 0.01 && ylo - sh <= M.rMax + 0.01 && maxX - sd >= M.xMin;
      res.support = sup;
      res.x = (sup ? maxX - sd : maxX) + (step.xAdjust || 0);
      res.r = clamp(Math.round((sup ? ylo - sh : ylo) * 100) / 100, M.rMin, M.rMax) + (step.rAdjust || 0);
      if (res.x < M.xMin || res.x > M.xMax) res.problems.push(`cữ X ${res.x.toFixed(1)} ngoài hành trình ${M.xMin}–${M.xMax}`);
      const face = sup ? res.r + sh : res.r, faceTop = sup ? res.r + M.fingerHeight : res.r + (sh > 0 && sd > 0 ? sh : M.fingerHeight);
      if (face > yhi + 0.01 || faceTop < ylo - 0.01) res.problems.push("ngón cữ không tì được mép tôn (R)");
      const low = lower();
      for (const p of SAMPLES) {
        const s = p === 0 ? s0 : pose(L, done, a, step.backIsAfter, p);
        const tools = low.concat(upper(s.topAtBend), finger(M, res.x + (p > 0 ? M.xRetract : 0), res.r));
        for (const [pc, t] of hits(s, tools, 0.2)) {
          // ngón cữ có khớp mềm: tôn hất lên trong lúc chấn thì ngón cữ bật lên theo
          if (p > 0 && M.fingerHinge && t.tag === "ngón cữ sau") { res.fingerLift = true; continue; }
          if (!res.collisions.some(c => c.with === t.tag && !c.openRam)) res.collisions.push({ progress: p, with: t.tag, openRam: false, flange: pc.flange, bend: pc.bend });
        }
      }
      const s1 = pose(L, done, a, step.backIsAfter, 1);
      let open = Math.max(s0.topAtBend + M.openGap, res.yMute + 1);
      const any = (s, y) => !hits(s, upper(y), 0.05).next().done;
      while (open <= M.yMax && (any(s0, open) || any(s1, open))) open += 5;
      if (open > M.yMax) {
        open = M.yMax;
        const h = hits(s1, upper(open), 0.05).next().value || hits(s0, upper(open), 0.05).next().value;
        if (h) res.collisions.push({ progress: 1, with: h[1].tag, openRam: true, flange: h[0].flange, bend: h[0].bend });
      }
      res.yOpen = Math.round(open * 10) / 10;
      return finish(res);
    }
    function finish(r) {
      r.ok = r.problems.length === 0 && r.collisions.length === 0;
      r.summary = r.ok ? (r.fingerLift ? "OK, ngón cữ bật lên" : "OK") : [...new Set(r.problems.concat(r.collisions.map(c => (c.openRam ? `mở dầm vẫn vướng ${c.with}` : `chạm ${c.with} ở ${Math.round(c.progress * 100)}%`))))].join("; ");
      return r;
    }
    function check(done, step) {
      const plain = !step.xAdjust && !step.yAdjust && !step.rAdjust;
      let mask = 0; for (let j = 0; j < done.length; j++) if (done[j]) mask |= 1 << j;
      const key = `${mask}|${step.bend}|${step.backIsAfter}`;
      if (plain && n < 31 && cache.has(key)) return cache.get(key);
      const r = evaluate(done, step);
      if (plain && n < 31) cache.set(key, r);
      return r;
    }
    function allowed(done, b) {
      const x = P.bends[b]; if (!isBump(x)) return true;
      const first = x.bumpIndex === 0, last = x.bumpIndex === x.bumpCount - 1;
      let anyDone = false; for (let j = b - x.bumpIndex; j < b - x.bumpIndex + x.bumpCount; j++) anyDone = anyDone || done[j];
      if (!anyDone) return first || last;
      return (!first && done[b - 1]) || (!last && done[b + 1]);
    }
    function checkAll(steps) {
      const done = new Array(n).fill(false), r = [];
      for (const st of steps) { if (st.bend < 0 || st.bend >= n) continue; r.push(check(done, st)); done[st.bend] = true; }
      return r;
    }
    function cost(prev, cur, b) {
      let c = 1 + b * 1e-4;
      const bb = P.bends[b], pos = L.bendLines[b], back = cur.step.backIsAfter ? L.flatLength - pos : pos;
      if (isBump(bb)) {
        // chấn cung: từ trong ra — nhát đầu đẩy phôi vào trong hết (cữ xa nhất), các nhát sau cữ đẩy phôi dần ra phía người đứng máy
        // (chiều dài phôi duỗi từ đường chấn tới mép tì cữ phải giảm dần)
        const pb = prev ? prev.step.bend : -1, same = prev && isBump(P.bends[pb]) && P.bends[pb].source === bb.source;
        if (!same) c += (L.flatLength - back) / 200;
        else if (back > (prev.step.backIsAfter ? L.flatLength - L.bendLines[pb] : L.bendLines[pb]) + 0.01) c += 50;
      } else {
        // phần phôi lớn nằm phía người đứng máy, phần nhỏ đưa vào cữ sau
        if (back > L.flatLength - back + 0.5) c += 3;
      }
      if (!prev) c += (cur.flipped ? 0.5 : 0) + cur.x / 5000;
      else { if (prev.flipped !== cur.flipped) c += 4; else if (prev.step.backIsAfter !== cur.step.backIsAfter) c += 2; c += Math.abs(prev.x - cur.x) / 1000; }
      return c;
    }
    function countStates() {
      if (n > 30) return Infinity; let c = 1;
      for (const b of P.bends) { if (!isBump(b)) c *= 2; else if (b.bumpIndex === 0) c *= (b.bumpCount + 1) * (b.bumpCount + 2) / 2; }
      return c;
    }
    const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
    const doneOf = mask => Array.from({ length: n }, (_, j) => ((mask >> j) & 1) === 1);
    function dp() {
      const full = (1 << n) - 1, best = new Map();
      for (let b = 0; b < n; b++) for (const back of [true, false]) {
        if (!allowed(new Array(n).fill(false), b)) continue;
        const chk = check(new Array(n).fill(false), { bend: b, backIsAfter: back }); if (!chk.ok) continue;
        const key = `${1 << b}:${b * 2 + (back ? 1 : 0)}`, c = cost(null, chk, b), e = best.get(key);
        if (!e || e.cost > c) best.set(key, { mask: 1 << b, cost: c, from: null, chk });
      }
      for (let size = 1; size < n; size++) {
        for (const [k, v] of [...best.entries()].filter(([, v]) => bits(v.mask) === size)) {
          const done = doneOf(v.mask);
          for (let b = 0; b < n; b++) {
            if (done[b] || !allowed(done, b)) continue;
            for (const back of [true, false]) {
              const chk = check(done, { bend: b, backIsAfter: back }); if (!chk.ok) continue;
              const m2 = v.mask | (1 << b), key = `${m2}:${b * 2 + (back ? 1 : 0)}`, c = v.cost + cost(v.chk, chk, b), e = best.get(key);
              if (!e || e.cost > c) best.set(key, { mask: m2, cost: c, from: k, chk });
            }
          }
        }
      }
      const ends = [...best.entries()].filter(([, v]) => v.mask === full).sort((a, b) => a[1].cost - b[1].cost);
      if (!ends.length) return partial();
      const checks = []; let cur = ends[0][0];
      while (cur) { const e = best.get(cur); checks.unshift(e.chk); cur = e.from; }
      let flips = 0; for (let i = 1; i < checks.length; i++) if (checks[i].flipped !== checks[i - 1].flipped) flips++;
      return { steps: checks.map(c => c.step), checks, complete: true, note: `Tìm được thứ tự không va chạm, lật tôn ${flips} lần` };
    }
    function dfs() {
      const done = new Array(n).fill(false), checks = []; let nodes = 0;
      const go = () => {
        if (checks.length === n) return true; if (++nodes > 20000) return false;
        const cand = [];
        for (let b = 0; b < n; b++) { if (done[b] || !allowed(done, b)) continue; for (const back of [true, false]) { const chk = check(done, { bend: b, backIsAfter: back }); if (chk.ok) cand.push([cost(checks[checks.length - 1], chk, b), chk]); } }
        cand.sort((a, b) => a[0] - b[0]);
        for (const [, chk] of cand) { checks.push(chk); done[chk.step.bend] = true; if (go()) return true; checks.pop(); done[chk.step.bend] = false; }
        return false;
      };
      if (go()) return { steps: checks.map(c => c.step), checks, complete: true, note: "Tìm được thứ tự không va chạm" };
      return partial();
    }
    function partial() {
      const done = new Array(n).fill(false), checks = [];
      for (let k = 0; k < n; k++) {
        let pick = null, pc = Infinity;
        for (let b = 0; b < n; b++) { if (done[b] || !allowed(done, b)) continue; for (const back of [true, false]) { const chk = check(done, { bend: b, backIsAfter: back }); const c = (chk.ok ? 0 : 100 * (chk.problems.length + chk.collisions.length)) + cost(checks[checks.length - 1], chk, b); if (c < pc) { pc = c; pick = chk; } } }
        checks.push(pick); done[pick.step.bend] = true;
      }
      return { steps: checks.map(c => c.step), checks, complete: false, note: "Không tìm được thứ tự nào hoàn toàn không va chạm. Thử dao cổ ngỗng, cối khác hoặc sửa kích thước." };
    }
    function autoSequence() {
      if (n === 0) return { steps: [], checks: [], complete: true, note: "Tấm phẳng, không có đường chấn" };
      return countStates() <= 6000 ? dp() : dfs();
    }
    return { check, checkAll, autoSequence, isFlipped, upper, lower, n };
  }

  // ---------------------------------------------------------------- G-code
  const F = v => String(Math.round(v * 1000) / 1000);
  const C = s => String(s).replace(/\(/g, "[").replace(/\)/g, "]").replace(/;/g, ",");
  function gcode(P, L, M, checks, count) {
    const g = [`(MachTech Chấn - ${C(P.name)})`, `(Tôn ${F(L.T)} mm ${C(L.material.name)}, dài chấn ${F(P.width)} mm, phôi duỗi ${L.flatLength.toFixed(2)} mm)`,
      `(Dao ${C(L.punch.name)}, cối ${C(L.die.name)}, lực ${L.tonnage.toFixed(1)} tấn)`, "G21 G90 G94"];
    const openAll = L.T + M.openGap;
    if (!M.hydraulic) g.push(`G0 Y${F(openAll)} A${F(openAll)}`); else if (M.inTop > 0) g.push(`M66 P${M.inTop} L3 Q1 (dầm phải ở trên)`);
    for (let rep = 0; rep < Math.max(1, count || 1); rep++)
      checks.forEach((c, i) => {
        const b = L.part.bends[c.step.bend], prev = checks[i - 1];
        g.push(`(Bước ${i + 1}: đường ${L.bendName(c.step.bend)}, ${F(b.angle)} độ${c.flipped ? ", LẬT MẶT tôn" : ""}${prev && prev.step.backIsAfter !== c.step.backIsAfter && prev.flipped === c.flipped ? ", QUAY ĐẦU tôn" : ""}${c.support ? ", tì bậc trên ngón cữ" : ""})`);
        stroke(g, M, c.x, c.r, c.y, c.yOpen, c.yMute);
      });
    if (!M.hydraulic) g.push(`G0 Y${F(openAll)} A${F(openAll)}`);
    g.push("M30"); return g;
  }
  function stroke(g, M, x, r, y, yOpen, yMute, y2, hold, delay) {
    const dwell = hold ?? M.dwell, ram = (a, b) => `Y${F(a)} A${F((b ?? a) + M.y2Offset)}`;
    if (!M.hydraulic) g.push(`G0 Y${F(yOpen)} A${F(yOpen)}`);
    g.push(`G0 X${F(x)} Z${F(r)}` + (M.hydraulic ? " " + ram(y, y2) : ""));
    if (delay > 0) g.push(`G4 P${F(delay)} (trễ)`);
    if (M.hydraulic) {
      if (M.pedalInput > 0) g.push(`M66 P${M.pedalInput} L3 Q0 (chờ đạp bàn đạp)`);
      g.push(`M64 P${M.outDown} (dầm xuống)`);
      if (M.inMid > 0) g.push(`M66 P${M.inMid} L3 Q${F(M.switchTimeout)} (chờ công tắc giữa)`);
      if (M.outSlow > 0) g.push(`M64 P${M.outSlow} (nén chậm)`);
      g.push(`G4 P${F(M.pressTime + dwell)} (nén tới chặn)`);
      if (M.outSlow > 0) g.push(`M65 P${M.outSlow}`);
      g.push(`M65 P${M.outDown}`, `M64 P${M.outUp} (dầm lên)`);
      g.push(M.inTop > 0 ? `M66 P${M.inTop} L3 Q${F(M.switchTimeout)} (chờ công tắc trên)` : "G4 P3", `M65 P${M.outUp}`);
      return;
    }
    if (M.pedalInput > 0) g.push(`M66 P${M.pedalInput} L3 Q0 (chờ đạp bàn đạp)`);
    g.push(`G1 Y${F(yMute)} A${F(yMute)} F${F(M.fastSpeed)}`, `G1 ${ram(y, y2)} F${F(M.pressSpeed)}`);
    if (dwell > 0) g.push(`G4 P${F(dwell)}`);
    g.push(`G1 Y${F(yOpen)} A${F(yOpen)} F${F(M.returnSpeed)}`);
  }

  root.Brake = { v2, convex, rect, overlap, decompose, outlinePts, MATERIALS, PUNCHES, DIES, defaultMachine, punchPieces, diePieces, framePieces, finger, grooveDepth,
    bend, part, TEMPLATES, autoHits, stroke, expanded, validate, recommendedV, tonnage, minFlange, tipY, deviationAt, deviation, sign, layout, pose, finished, planner, gcode };
})(typeof window !== "undefined" ? window : globalThis);
