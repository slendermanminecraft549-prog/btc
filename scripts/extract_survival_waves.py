"""Extract all 20 waves (73 original armies) from Battle Cry Age of Myths.swf ModelSurvivalArmyEnum."""
from __future__ import annotations

import glob
import json
import os
import re
import sys
from pathlib import Path

SCRATCH_DIR = Path(r"C:\Users\Admin\.gemini\antigravity\brain\a9aec510-aeb1-4142-b423-f63da3a8cdbc\scratch")
SWF_PATH = Path(r"E:\battle cry\Battle Cry Age of Myths.swf")
CATALOG_GLOB = str(Path(r"e:\battle cry\btc\src\data\catalog\*.catalog.ts"))
OUT_JSON = Path(r"e:\battle cry\btc\src\data\survivalWaves.json")

os.chdir(str(SWF_PATH.parent))
sys.path.insert(0, str(SCRATCH_DIR))
from dump_abc import AbcReader, read_SwfAbc  # type: ignore
from disasm_battle import disasm  # type: ignore


def build_swf_item_map() -> dict[int, dict[str, str]]:
    mapping: dict[int, dict[str, str]] = {}
    for path in sorted(glob.glob(CATALOG_GLOB)):
        txt = Path(path).read_text(encoding="utf-8")
        for m in re.finditer(r"mkItem\((\{.*?\})\)", txt):
            obj = json.loads(m.group(1))
            mapping[int(obj["swfId"])] = {
                "id": obj["id"],
                "slot": obj["slot"],
                "wk": obj.get("wk", ""),
            }
    return mapping


def decode_slot(swf_id_str: str, item_map: dict[int, dict[str, str]]) -> str | None:
    sid = int(swf_id_str)
    if sid < 0:
        return None
    if sid not in item_map:
        raise ValueError(f"Unknown swfId={sid} not found in TS catalog")
    return item_map[sid]["id"]


def decode_army(raw_str: str, item_map: dict[int, dict[str, str]]) -> dict:
    parts = raw_str.split("[A]")
    army_name = parts[2] if len(parts) > 2 else "SurvivalWave"
    num_units = int(parts[9])

    speed_map = {0: "HOLD", 1: "SLOW", 2: "FAST"}
    units: list[dict] = []
    unit_id_to_idx: dict[int, int] = {}

    for i in range(num_units):
        u = parts[10 + i].split("[U]")
        uid = int(u[0])
        uname = u[4] or f"Unit{uid}"
        slots = u[7].split("[PE]")
        slot_swfs = [int(s.split("[M]")[1]) for s in slots[:5]]

        creature_swf = slot_swfs[0]
        creature_meta = item_map.get(creature_swf) if creature_swf >= 0 else None
        is_artillery = bool(creature_meta and creature_meta["wk"] == "artillery")

        if is_artillery:
            loadout = {
                "creatureId": creature_meta["id"],
                "weaponId": None,
                "shieldId": None,
                "armorId": None,
                "specialId": None,
            }
        else:
            creature_id = decode_slot(str(slot_swfs[0]), item_map) or "crt_human"
            loadout = {
                "creatureId": creature_id,
                "weaponId": decode_slot(str(slot_swfs[1]), item_map),
                "shieldId": decode_slot(str(slot_swfs[2]), item_map),
                "armorId": decode_slot(str(slot_swfs[3]), item_map),
                "specialId": decode_slot(str(slot_swfs[4]), item_map),
            }

        unit_id_to_idx[uid] = len(units)
        units.append({"name": uname, "loadout": loadout})

    squad_speeds: list[str] = ["HOLD", "HOLD", "HOLD", "HOLD", "HOLD"]
    placements: list[dict] = []

    for sq_i in range(5):
        sq_idx_in_parts = 10 + num_units + sq_i
        if sq_idx_in_parts >= len(parts):
            break
        s = parts[sq_idx_in_parts].split("[S]")
        if len(s) < 21:
            continue
        squad_index = int(s[0]) - 1
        speed_val = int(s[2])
        if 0 <= squad_index < 5:
            squad_speeds[squad_index] = speed_map.get(speed_val, "HOLD")

        for cell_idx in range(18):
            cell_val = int(s[3 + cell_idx])
            if cell_val >= 0 and cell_val in unit_id_to_idx:
                placements.append(
                    {
                        "unitIdx": unit_id_to_idx[cell_val],
                        "squadIndex": squad_index,
                        "col": cell_idx // 6,
                        "row": cell_idx % 6,
                    }
                )

    return {
        "name": army_name,
        "squadSpeeds": squad_speeds,
        "units": units,
        "placements": placements,
    }


def extract_waves() -> None:
    item_map = build_swf_item_map()
    blobs = read_SwfAbc(str(SWF_PATH))
    abc = AbcReader(blobs[1][1])

    init_code = ""
    for c in abc.classes:
        if c["name"] == "com.battlecry.meta.model::ModelSurvivalArmyEnum":
            for t in c["ctraits"]:
                if t[0] == "method" and "Init" in t[1]:
                    init_code = disasm(abc, abc.bodies[t[2]])
                    break

    if not init_code:
        raise RuntimeError("ModelSurvivalArmyEnum.Init not found in SWF")

    local_armies: dict[str, str] = {}
    waves: list[list[dict]] = [[] for _ in range(20)]

    lines = init_code.splitlines()
    last_string = ""
    current_local = ""

    for raw_line in lines:
        line = raw_line.strip()
        s_match = re.search(r"pushstring '(.+)'$", line)
        if s_match and "[A]" in s_match.group(1):
            last_string = s_match.group(1)
            continue

        set_match = re.search(r"setlocal(?:_(\d+)|\s+(\d+))$", line)
        if set_match:
            current_local = set_match.group(1) or set_match.group(2)
            continue

        if "callpropvoid Decode, 1" in line and current_local and last_string:
            local_armies[current_local] = last_string
            last_string = ""
            continue

        wave_match = re.search(r"getlex SURVIVAL_WAVE_(\d+)$", line)
        if wave_match:
            wave_idx = int(wave_match.group(1)) - 1
            cur_wave = wave_idx
            continue

        if "cur_wave" in locals():
            loc_match = re.search(r"getlocal(?:_(\d+)|\s+(\d+))$", line)
            if loc_match:
                lid = loc_match.group(1) or loc_match.group(2)
                if lid in local_armies:
                    waves[cur_wave].append(decode_army(local_armies[lid], item_map))
                continue
            if "callpropvoid http://adobe.com/AS3/2006/builtin::push" in line:
                del cur_wave

    total = sum(len(w) for w in waves)
    print(f"Extracted {len(waves)} waves, {total} armies total")
    for idx, w in enumerate(waves, start=1):
        assert len(w) > 0, f"Wave {idx} is empty!"
        for a in w:
            assert len(a["placements"]) > 0, f"Wave {idx} army {a['name']} has no placements!"
    OUT_JSON.write_text(json.dumps({"waves": waves}, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_JSON} ({OUT_JSON.stat().st_size} bytes)")


if __name__ == "__main__":
    extract_waves()
