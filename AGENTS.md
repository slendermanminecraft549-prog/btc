# Project Rules: BattleCry Remake
- Tech stack: TypeScript, Vite, Phaser 3 (hoặc HTML5 Canvas).
- Tách biệt hoàn toàn logic mô phỏng (simulation/entities/combat) khỏi lớp hiển thị (rendering/UI).
- Mỗi file tối đa 250 dòng; chia nhỏ theo module: `units/`, `combat/`, `squads/`, `economy/`, `scenes/`.
- Trước khi viết code cho tính năng mới, luôn xuất bản kế hoạch ngắn (Implementation Plan) để tôi duyệt trước.

## Mục tiêu dự án
- Remake trung thực 1:1 game Flash `Battle Cry Age of Myths.swf` trên nền TypeScript + Vite + Phaser 3: giữ nguyên đồ họa vector, rig xương nhân vật, âm thanh, bố cục UI, toàn bộ trang bị, cơ chế chiến đấu và chiến dịch.

## Kiến trúc & Tài nguyên SWF
- `src/simulation/`: toàn bộ logic chiến đấu/kinh tế thuần TypeScript (**0** import Phaser).
- `src/data/catalog/`: cơ sở dữ liệu đủ 344 item gốc (`creatures`, `weapons1`, `weapons2`, `shields`, `armors`, `specials`).
- `src/rendering/` & `src/scenes/`: hiển thị Phaser 3 HiDPI 3x, nạp SVG động (`DynamicSvgLoader.ts`), giao diện & âm thanh.
- Script trích xuất từ SWF: `scripts/extract_rigs.py`, `scripts/extract_vectors.py`.
- Tài liệu giải mã SWF từ phiên trước (nếu cần tra cứu sâu): nằm ở thư mục scratch của conversation `a9aec510-aeb1-4142-b423-f63da3a8cdbc` (`all_344_swf_items.json`, `battle_disasm.txt`, `unit_equip_view_disasm.txt`, `swf_equip_enum.txt`, `items_master.xml`).

