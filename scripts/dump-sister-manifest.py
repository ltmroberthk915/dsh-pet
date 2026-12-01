import json
import sys

path = sys.argv[1] if len(sys.argv) > 1 else "assets/gemini/pet.json"
d = json.load(open(path, encoding="utf-8"))
print("id:", d["id"], "renderer:", d["renderer"])
for n, t in d["frames2d"]["tracks"].items():
    print(f"{n:14s} n={len(t['frames']):3d} loop={t.get('loop', True)!s:5s} fallback={t.get('fallback', '-')}")
print("phases:", d["frames2d"]["phases"])
gp = d.get("gameplay", {})
print("gameplay keys:", list(gp.keys()))
print("idleDirector acts:", [a["track"] for a in gp.get("idleDirector", {}).get("acts", [])])
print("work:", gp.get("work"))
print("sleep:", gp.get("sleep"))
print("dragState:", gp.get("dragState"), "dragEndState:", gp.get("dragEndState"))
print("touch zones:", [z["name"] for z in gp.get("touch", {}).get("zones", [])])
