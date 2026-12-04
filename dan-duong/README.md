# MachTech Dẫn Đường (PWA)

App dẫn đường bản đồ 3D chạy trên trình duyệt điện thoại, chỉ dùng dịch vụ miễn phí:
- Bản đồ + nhà 3D: OpenFreeMap (dữ liệu OpenStreetMap), MapLibre GL JS 5.6
- Vệ tinh: Esri World Imagery
- Tìm đường: OSRM công khai (ô tô, có tốc độ giới hạn), Valhalla FOSSGIS (xe máy), routing.openstreetmap.de (đi bộ)
- Tìm địa điểm: Photon (komoot) + Nominatim
- Thời tiết: Open-Meteo
- Giọng nói: Web Speech API, giọng vi-VN có sẵn trên máy

Các máy chủ công khai miễn phí có giới hạn lượt dùng, hợp cho dùng thử/ít người. Khi bán cho nhiều người nên tự dựng OSRM/Valhalla + tile.
