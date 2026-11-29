"""Extract all 48 Campaign stages (3 chapters), enemy armies, rewards, and texts from Battle Cry Age of Myths.swf."""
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
OUT_STAGES_JSON = Path(r"e:\battle cry\btc\src\data\campaignStages.json")
OUT_TEXTS_JSON = Path(r"e:\battle cry\btc\src\data\campaignTexts.en.json")

os.chdir(str(SWF_PATH.parent))
sys.path.insert(0, str(SCRATCH_DIR))
from dump_abc import AbcReader, read_SwfAbc  # type: ignore
from disasm_battle import OPS, disasm  # type: ignore
sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_survival_waves import build_swf_item_map, decode_army  # type: ignore


BG_ID_TO_THEME: dict[str, str] = {
    "ID_BACKGROUND1": "cavern",
    "ID_BACKGROUND2": "village",
    "ID_BACKGROUND3": "desert",
    "ID_BACKGROUND4": "valley",      # bmp_3086 (or overridden by bgKey)
    "ID_BACKGROUND5": "bridge",
    "ID_BACKGROUND6": "woods",
    "ID_BACKGROUND7": "swamp",
    "ID_BACKGROUND8": "wasteland",   # bmp_3077
    "ID_BACKGROUND9": "valley",      # bmp_3080
    "ID_BACKGROUND10": "woods",      # bmp_3875
    "ID_BACKGROUND11": "valley",
    "ID_BACKGROUND12": "snow",       # bmp_3840
    "ID_BACKGROUND13": "snow",
    "ID_BACKGROUND14": "crypt",      # bmp_3862
    "ID_BACKGROUND15": "crypt",
    "ID_BACKGROUND16": "wasteland",
}

BG_ID_TO_KEY: dict[str, str] = {
    "ID_BACKGROUND1": "bg_cavern",
    "ID_BACKGROUND2": "bg_village",
    "ID_BACKGROUND3": "bg_desert",
    "ID_BACKGROUND4": "bg_swf_4",
    "ID_BACKGROUND5": "bg_bridge",
    "ID_BACKGROUND6": "bg_woods",
    "ID_BACKGROUND7": "bg_swamp",
    "ID_BACKGROUND8": "bg_swf_8",
    "ID_BACKGROUND9": "bg_campaign",
    "ID_BACKGROUND10": "bg_swf_10",
    "ID_BACKGROUND11": "bg_valley",
    "ID_BACKGROUND12": "bg_swf_12",
    "ID_BACKGROUND13": "bg_snow",
    "ID_BACKGROUND14": "bg_swf_14",
    "ID_BACKGROUND15": "bg_crypt",
    "ID_BACKGROUND16": "bg_wasteland",
}


def build_equip_const_to_ts_id(item_map: dict[int, dict[str, str]]) -> dict[str, str]:
    raw = json.loads((SCRATCH_DIR / "all_344_swf_items.json").read_text(encoding="utf-8"))
    const_map: dict[str, str] = {}
    for entry in raw:
        swf_id = int(entry["id"])
        cname = entry["const"]
        if swf_id in item_map:
            const_map[cname] = item_map[swf_id]["id"]
    return const_map


def extract_all_en_texts(abc: AbcReader) -> dict[str, str]:
    """Read raw ABC bytecode of BC_TextFactory::AddText to preserve verbatim UTF-8 strings."""
    code: bytes | None = None
    for c in abc.classes:
        if c["name"] == "com.battlecry.multilingual::BC_TextFactory":
            for t in c["ctraits"] + c["itraits"]:
                if t[0] == "method" and "AddText" in t[1] and t[2] in abc.bodies:
                    code = abc.bodies[t[2]]
                    break
    if code is None:
        raise RuntimeError("BC_TextFactory::AddText not found")

    texts: dict[str, str] = {}
    p = 0
    n = len(code)
    stack: list[tuple[str, str]] = []

    def u30() -> int:
        nonlocal p
        r, s = 0, 0
        while True:
            b = code[p]
            p += 1
            r |= (b & 0x7F) << s
            if not (b & 0x80):
                return r
            s += 7

    def s24() -> None:
        nonlocal p
        p += 3

    while p < n:
        op = code[p]
        p += 1
        if op not in OPS:
            break
        nm, spec = OPS[op]
        m_val = ""
        s_val = ""
        u_vals: list[int] = []
        for ch in spec:
            if ch == "u":
                u_vals.append(u30())
            elif ch == "b":
                p += 1
            elif ch == "j":
                s24()
            elif ch == "s":
                s24()
                cnt = u30()
                for _ in range(cnt + 1):
                    s24()
            elif ch == "m":
                m_val = abc.mnames[u30()]
            elif ch in ("i", "U", "d", "M", "c"):
                u30()
            elif ch == "S":
                s_val = abc.strings[u30()]

        if nm == "getlex":
            stack.append(("lex", m_val))
        elif nm == "pushstring":
            stack.append(("str", s_val))
        elif nm == "callpropvoid" and m_val.endswith("AddText") and u_vals and u_vals[0] == 2:
            if len(stack) >= 3:
                val, key, lang = stack[-1], stack[-2], stack[-3]
                if lang == ("lex", "LANGUAGE_EN") and key[0] == "lex" and val[0] == "str":
                    texts[key[1]] = val[1]
            stack.clear()
        elif nm in ("setproperty", "initproperty", "returnvoid", "callsupervoid"):
            stack.clear()
    return texts


def parse_item_rewards(init_code: str, const_to_ts_id: dict[str, str]) -> dict[str, list[dict[str, object]]]:
    rewards: dict[str, list[dict[str, object]]] = {}
    lines = init_code.splitlines()
    cur_var: str | None = None
    cur_qty: int | None = None
    for raw in lines:
        line = raw.strip()
        m_var = re.search(r"getlex com\.battlecry\.meta\.model:ModelCampaignEnum::(CAMPAIGN\w+_ITEMS_REWARD)$", line)
        if m_var:
            cur_var = m_var.group(1)
            rewards.setdefault(cur_var, [])
            continue
        if cur_var:
            m_q = re.search(r"(?:pushbyte|pushshort|pushint)\s+(\d+)$", line)
            if m_q:
                cur_qty = int(m_q.group(1))
                continue
            m_eq = re.search(r"getproperty\s+((?:CREATURE|WEAPON|SHIELD|ARMOR|SPECIAL)\w+)$", line)
            if m_eq and cur_qty is not None:
                cname = m_eq.group(1)
                if cname not in const_to_ts_id:
                    raise KeyError(f"Equipment constant {cname} not found in 344-item catalog")
                rewards[cur_var].append({"itemId": const_to_ts_id[cname], "qty": cur_qty})
                cur_qty = None
                continue
            if "callpropvoid http://adobe.com/AS3/2006/builtin::push" in line:
                cur_var = None
                cur_qty = None
    return rewards


def parse_armies(init_code: str, item_map: dict[int, dict[str, str]]) -> dict[str, dict]:
    armies: dict[str, dict] = {}
    cur_camp: str | None = None
    for raw in init_code.splitlines():
        line = raw.strip()
        m_c = re.search(r"getlex (CAMPAIGN\d+_\d+_\d+)$", line)
        if m_c:
            cur_camp = m_c.group(1)
            continue
        if cur_camp:
            m_s = re.search(r"pushstring '(.+)'$", line)
            if m_s and "[A]" in m_s.group(1):
                armies[cur_camp] = decode_army(m_s.group(1), item_map)
                cur_camp = None
    return armies


def aggregate_enemies_summary(army: dict) -> list[dict[str, object]]:
    """Aggregate exact cell placements into EnemyUnitSpec[] for summary UI."""
    counts: dict[tuple[int, int], int] = {}
    for pl in army["placements"]:
        key = (int(pl["unitIdx"]), int(pl["squadIndex"]))
        counts[key] = counts.get(key, 0) + 1
    out: list[dict[str, object]] = []
    for (uidx, sq), qty in sorted(counts.items(), key=lambda x: (x[0][1], x[0][0])):
        u = army["units"][uidx]
        out.append({
            "name": u["name"],
            "loadout": u["loadout"],
            "quantity": qty,
            "squadIndex": sq,
            "speed": army["squadSpeeds"][sq],
        })
    return out


def parse_campaigns_cinit(cinit_code: str) -> list[dict]:
    """Parse all 96 CreateModelCampaign calls, keeping the 48 real campaign stages (CAMPAIGN1/2/3)."""
    blocks = cinit_code.split("CreateModelCampaign")
    results: list[dict] = []
    # Each call is preceded by args and followed by setproperty CAMPAIGN...
    for idx in range(1, len(blocks)):
        arg_lines = blocks[idx - 1].splitlines()
        post_lines = blocks[idx].splitlines()[:4]
        var_name = None
        for pl in post_lines:
            m = re.search(r"setproperty (CAMPAIGN\d+_\d+_\d+)$", pl.strip())
            if m:
                var_name = m.group(1)
                break
        if not var_name:
            continue

        # Parse arguments from arg_lines backwards down to ModelCampaignEnum::_id increment
        # Look for the block starting after the previous setproperty or _id increment
        relevant: list[str] = []
        for al in reversed(arg_lines):
            s = al.strip()
            if "setproperty com.battlecry.meta.model:ModelCampaignEnum::_id" in s:
                break
            relevant.append(s)
        relevant.reverse()
        text_blob = "\n".join(relevant)

        stories = re.findall(r"getproperty (ID_CAMPAIGN\w+_STORY\d+)$", text_blob, re.M)
        tip_m = re.search(r"getproperty (ID_CAMPAIGN\w+_TIPS)$", text_blob, re.M)
        name_m = re.search(r"getproperty (ID_CAMPAIGN\w+_NAME)$", text_blob, re.M)
        act_m = re.search(r"getproperty (ACT[123])$", text_blob, re.M)
        chap_m = re.search(r"getproperty (CHAPTER[123])$", text_blob, re.M)
        rew_m = re.search(r"getlex com\.battlecry\.meta\.model:ModelCampaignEnum::(CAMPAIGN\w+_ITEMS_REWARD)$", text_blob, re.M)
        bg_m = re.search(r"getproperty (ID_BACKGROUND\d+)$", text_blob, re.M)

        if not name_m or not act_m:
            raise ValueError(f"Missing name or act in {var_name}")

        # Between Array end and name_m: tip (-1 or ID_*), endStory (ID_*), campaignIcon (int)
        arr_end = text_blob.find("constructprop Array")
        if arr_end < 0:
            arr_end = text_blob.find("callproperty Array")
        pre_name = text_blob[max(0, arr_end) : name_m.start()]
        end_props = [p for p in re.findall(r"getproperty (ID_\w+)$", pre_name, re.M) if not p.endswith("_TIPS")]
        end_story_id = end_props[-1] if end_props else None
        icon_nums = [int(x) for x in re.findall(r"(?:pushbyte|pushshort|pushint)\s+(-?\d+)$", pre_name, re.M)]
        campaign_icon = icon_nums[-1]

        # Between name_m and act_m: exactly [chapterStage, goldReward, boosterPackSwfId]
        mid_blob = text_blob[name_m.end() : act_m.start()]
        nums = [int(x) for x in re.findall(r"(?:pushbyte|pushshort|pushint)\s+(-?\d+)$", mid_blob, re.M)]
        if len(nums) < 3:
            raise ValueError(f"Unexpected numeric args for {var_name}: {nums}\n{mid_blob}")

        results.append({
            "varName": var_name,
            "storyIds": stories,
            "tipId": tip_m.group(1) if tip_m else None,
            "endStoryId": end_story_id,
            "campaignIcon": campaign_icon,
            "nameId": name_m.group(1),
            "chapterStage": nums[0],
            "goldReward": nums[1],
            "boosterPackSwfId": nums[2],
            "act": int(act_m.group(1)[-1]),
            "chapter": int(chap_m.group(1)[-1]) if chap_m else 1,
            "rewardVar": rew_m.group(1) if rew_m else None,
            "bgId": bg_m.group(1) if bg_m else "ID_BACKGROUND11",
        })
    return results


def main() -> None:
    item_map = build_swf_item_map()
    const_to_ts = build_equip_const_to_ts_id(item_map)

    blobs = read_SwfAbc(str(SWF_PATH))
    abc = AbcReader(blobs[1][1])

    en_texts = extract_all_en_texts(abc)
    print(f"Extracted {len(en_texts)} EN text entries from BC_TextFactory")

    camp_cinit = ""
    camp_init = ""
    for c in abc.classes:
        if c["name"] == "com.battlecry.meta.model::ModelCampaignEnum":
            camp_cinit = disasm(abc, abc.bodies[c["cinit"]])
            for t in c["ctraits"]:
                if t[0] == "method" and "Init" in t[1]:
                    camp_init = disasm(abc, abc.bodies[t[2]])
                    break

    raw_stages = parse_campaigns_cinit(camp_cinit)
    rewards_map = parse_item_rewards(camp_init, const_to_ts)
    armies_map = parse_armies(camp_init, item_map)

    # Order: Ch1 (1_1_1..1_1_9, 1_2_1..1_2_10, 1_3_1..1_3_10), Ch2 (2_1_1..2_1_9), Ch3 (3_1_1..3_1_10)
    raw_stages.sort(key=lambda s: (s["chapter"], s["chapterStage"]))
    assert len(raw_stages) == 48, f"Expected 48 stages, got {len(raw_stages)}"

    end_act_lookup: dict[tuple[int, int], int] = {
        (1, 9): 1,
        (1, 19): 2,
        (1, 29): 3,
        (2, 9): 4,
        (3, 10): 5,
    }

    stages_out: list[dict] = []
    texts_stages_out: dict[str, dict] = {}

    for global_id, st in enumerate(raw_stages, start=1):
        vname = st["varName"]
        army = armies_map[vname]
        item_rewards = rewards_map.get(st["rewardVar"] or "", [])
        name_txt = en_texts.get(st["nameId"] or "", vname)
        story_pages = [en_texts[sid] for sid in st["storyIds"] if sid in en_texts]
        end_story = en_texts.get(st["endStoryId"] or "", "")
        if not end_story:
            raise ValueError(f"Empty endStory for {vname} (endStoryId={st['endStoryId']})")
        tip_txt = en_texts.get(st["tipId"] or "", "")
        if not story_pages:
            raise ValueError(f"No story pages for {vname}")

        chap = st["chapter"]
        act = st["act"]
        ch_stg = st["chapterStage"]
        code = f"{chap}-{ch_stg}"
        end_frame = end_act_lookup.get((chap, ch_stg))

        stages_out.append({
            "id": global_id,
            "chapter": chap,
            "act": act,
            "chapterStage": ch_stg,
            "code": code,
            "campaignIcon": st["campaignIcon"],
            "iconKey": f"icon_stg_{st['campaignIcon']}",
            "theme": BG_ID_TO_THEME.get(st["bgId"], "valley"),
            "bgKey": BG_ID_TO_KEY.get(st["bgId"], "bg_valley"),
            "goldReward": st["goldReward"],
            "boosterPackSwfId": st["boosterPackSwfId"] if st["boosterPackSwfId"] >= 0 else None,
            "itemRewards": item_rewards,
            "isEndAct": end_frame is not None,
            "endActFrame": end_frame,
            "enemies": aggregate_enemies_summary(army),
            "enemyArmy": army,
        })

        texts_stages_out[str(global_id)] = {
            "name": name_txt,
            "storyPages": story_pages,
            "endStory": end_story,
            "tip": tip_txt,
        }

    random_tips = [
        en_texts[k]
        for k in sorted(en_texts.keys(), key=lambda x: int(x.rsplit("_", 1)[1]) if x.startswith("ID_RANDOM_TIPS_") and x.rsplit("_", 1)[1].isdigit() else 999)
        if k.startswith("ID_RANDOM_TIPS_") and en_texts[k].strip()
    ]

    texts_out = {
        "chapters": {
            "1": {
                "name": en_texts.get("ID_CHAPTER1_NAME", "Heroes"),
                "acts": {
                    "1": "Act 1",
                    "2": "Act 2",
                    "3": "Act 3",
                },
            },
            "2": {
                "name": en_texts.get("ID_CHAPTER2_NAME", "Ashes of Berhyte"),
                "acts": {
                    "1": en_texts.get("ID_CHAPTER2_1_NAME", "Act 1"),
                },
            },
            "3": {
                "name": en_texts.get("ID_CHAPTER3_NAME", "Age of Myths"),
                "acts": {
                    "1": en_texts.get("ID_CHAPTER3_1_NAME", "Act 1"),
                },
            },
        },
        "chapter1EndEpilogue": en_texts.get("ID_AUTO_END_ACT_3_TXT", ""),
        "chapter1CompletedTitle": en_texts.get("ID_AUTO_CHAPTER_3_COMPLETED", "CHAPTER 1 COMPLETED!"),
        "randomTips": random_tips,
        "stages": texts_stages_out,
    }

    OUT_STAGES_JSON.write_text(json.dumps({"stages": stages_out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_TEXTS_JSON.write_text(json.dumps(texts_out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(stages_out)} stages to {OUT_STAGES_JSON} ({OUT_STAGES_JSON.stat().st_size} bytes)")
    print(f"Wrote texts ({len(random_tips)} random tips) to {OUT_TEXTS_JSON} ({OUT_TEXTS_JSON.stat().st_size} bytes)")
    print("Non-empty boosterPackSwfId stages:", [(s["code"], s["boosterPackSwfId"]) for s in stages_out if s["boosterPackSwfId"] is not None])
    print("Used bgIds:", sorted(set(st["bgId"] for st in raw_stages)))


if __name__ == "__main__":
    main()
