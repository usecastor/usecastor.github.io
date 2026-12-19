#!/usr/bin/env python3
"""Render the 1200x630 social card from src/data/ledger.json.

Run automatically by scripts/sync-ledger.mjs when Pillow is installed.
Writes public/assets/og-card.png and src/data/og-card-meta.json (the sidecar
lets scripts/verify-data.mjs fail the build if the committed PNG is stale).
"""
import json
import os
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Pillow not installed; skipping OG card generation", file=sys.stderr)
    sys.exit(2)

ROOT = Path(__file__).resolve().parent.parent
LEDGER_PATH = ROOT / "src" / "data" / "ledger.json"
OUT_PNG = ROOT / "public" / "assets" / "og-card.png"
OUT_META = ROOT / "src" / "data" / "og-card-meta.json"

W, H = 1200, 630
BG = (247, 249, 252)
INK = (11, 19, 36)
INK2 = (51, 65, 85)
MUTED = (82, 96, 117)
COBALT = (15, 82, 238)
COBALT_DARK = (10, 62, 194)
PANEL = (10, 16, 29)
PANEL2 = (17, 26, 46)
WHITE = (255, 255, 255)
ICE = (226, 232, 240)


def load_font(candidates, size):
    for name in candidates:
        for base in (
            Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts",
            Path("/usr/share/fonts/truetype"),
            Path("/Library/Fonts"),
        ):
            p = base / name
            if p.exists():
                try:
                    return ImageFont.truetype(str(p), size)
                except OSError:
                    pass
    return ImageFont.load_default(size)


F_BOLD = ["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"]
F_SEMI = ["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"]
F_REG = ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"]
F_MONO = ["consola.ttf", "cour.ttf", "DejaVuSansMono.ttf"]


def hex_to_rgb(_):
    return None


def build_spec(payload):
    ledger = payload["ledger"]
    v2 = payload.get("v2EngineCohort") or {}
    decode = v2.get("decodeTps", ledger.get("decodeTps"))
    cache = v2.get("cacheHitPct", ledger.get("cacheHitPct"))
    ctx = str(ledger.get("context", "500K daily")).replace(" daily", " ctx")
    return {
        "updated": payload["updated"],
        "updatedLabel": payload["updatedLabel"],
        "days": ledger["days"],
        "totalTokensDisplay": ledger["totalTokensDisplay"],
        "decodeTps": decode,
        "cacheHitPct": cache,
        "context": ctx,
        "netSavingsPct": ledger["netSavingsPct"],
        "model": ledger.get("model", ""),
        "engine": ledger.get("engine", ""),
    }


def rounded(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def main():
    payload = json.loads(LEDGER_PATH.read_text(encoding="utf-8"))
    spec = build_spec(payload)
    OUT_META.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")

    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # Alpine geometry on the right (light icy facets, matching site art direction).
    d.polygon([(700, 630), (900, 300), (1010, 430), (1100, 180), (1200, 320), (1200, 630)], fill=(232, 238, 246))
    d.polygon([(820, 630), (1000, 380), (1080, 470), (1200, 290), (1200, 630)], fill=(214, 223, 236))
    d.polygon([(960, 630), (1100, 420), (1200, 500), (1200, 630)], fill=(196, 208, 226))
    d.polygon([(1040, 630), (1120, 500), (1200, 560), (1200, 630)], fill=(176, 191, 214))
    # Glacial river hint
    d.polygon([(1085, 630), (1120, 540), (1150, 560), (1120, 630)], fill=(147, 197, 253))

    # Brand mark: twin-peak alpine glyph with cobalt river.
    d.polygon([(58, 104), (72, 74), (78, 80), (84, 58), (93, 78), (98, 73), (108, 64), (121, 104)], fill=INK)
    d.polygon([(84, 58), (93, 78), (98, 73), (108, 64), (121, 104), (92, 104)], fill=COBALT)
    d.text((136, 60), "CASTOR", font=load_font(F_BOLD, 27), fill=INK)
    d.text(
        (136, 93),
        "PRIVATE AI INFRASTRUCTURE  ·  ON-PREM & VPC",
        font=load_font(F_MONO, 11),
        fill=INK2,
    )

    # Headline
    f_h1 = load_font(F_BOLD, 78)
    d.text((62, 168), "Private AI", font=f_h1, fill=INK)
    d.text((62, 252), "without the cloud", font=f_h1, fill=COBALT)
    d.text((62, 336), "tax.", font=f_h1, fill=COBALT_DARK)

    # Stat panel
    panel_top, panel_bottom = 438, 548
    rounded(d, (62, panel_top, 1138, panel_bottom), 18, PANEL)
    stats = [
        (f"{spec['decodeTps']} tok/s", "Decode · v2 engine cohort"),
        (f"{spec['cacheHitPct']}%", "KV prefix-cache hit"),
        (spec["context"], f"{spec['engine']} · v2"),
        (f"{spec['netSavingsPct']}%", f"Cloud bill avoided · {spec['days']}d"),
    ]
    col_w = (1138 - 62) / len(stats)
    f_val = load_font(F_BOLD, 34)
    f_val_sm = load_font(F_BOLD, 30)
    f_sub = load_font(F_MONO, 11)
    for i, (val, label) in enumerate(stats):
        x = 62 + i * col_w + 28
        if i > 0:
            d.line([(62 + i * col_w, panel_top + 20), (62 + i * col_w, panel_bottom - 20)], fill=(38, 52, 78), width=1)
        vf = f_val if d.textlength(val, font=f_val) <= col_w - 46 else f_val_sm
        # Highlight the unit in cobalt where present.
        if val.endswith(" tok/s"):
            major, unit = val[: -len(" tok/s")], " tok/s"
            d.text((x, panel_top + 20), major, font=vf, fill=WHITE)
            mx = d.textlength(major, font=vf)
            d.text((x + mx, panel_top + 20), unit, font=load_font(F_BOLD, 20), fill=(96, 165, 250))
        else:
            d.text((x, panel_top + 20), val, font=vf, fill=WHITE)
        d.text((x, panel_top + 72), label, font=f_sub, fill=(148, 163, 184))

    # Footer
    d.text(
        (62, 580),
        f"usecastor.dev  ·  {spec['updatedLabel']}  ·  {spec['totalTokensDisplay']} tokens",
        font=load_font(F_MONO, 13),
        fill=MUTED,
    )
    right = "AGPL-3.0  ·  commercial deployments"
    fr = load_font(F_MONO, 13)
    d.text((1138 - d.textlength(right, font=fr), 580), right, font=fr, fill=MUTED)

    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT_PNG, optimize=True)
    print(f"Wrote {OUT_PNG.relative_to(ROOT)} ({OUT_PNG.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
