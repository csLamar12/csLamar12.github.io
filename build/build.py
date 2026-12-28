"""Generated assets for the portfolio: favicon, touch icon, OG card, and the
CV as a PDF built from the same projects.json the site reads, so the two can
never disagree.

Run:  python3 build/build.py     (needs Chrome; fonts are fetched from Google)
"""
from __future__ import annotations

import json
import pathlib
import shutil
import subprocess
import tempfile
import time

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
DATA = json.loads((ROOT / "projects.json").read_text())["projects"]

INK, INK2, PAPER, PAPER2, AMBER = "#15120e", "#1c1813", "#f1ece2", "#b3a996", "#e6a53a"
FONTS = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800'
         '&family=Instrument+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">')

PERSON = {
    "name": "Lamar Haye",
    "headline": "Full-stack developer. Mobile apps, web apps, and the backends, payments and infrastructure under them.",
    "location": "Westmoreland, Jamaica",
    "email": "lhaye38@gmail.com",
    "github": "github.com/csLamar12",
    "site": "cslamar12.github.io",
    "company": "anchorpointja.com",
}


def chrome(args: list[str], out: pathlib.Path) -> None:
    out.unlink(missing_ok=True)
    profile = tempfile.mkdtemp(prefix="lhchrome-")
    proc = subprocess.Popen(
        [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
         "--no-default-browser-check", f"--user-data-dir={profile}", "--virtual-time-budget=12000"] + args,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        deadline, last = time.time() + 90, -1
        while time.time() < deadline:
            if out.exists():
                size = out.stat().st_size
                if size and size == last:
                    break
                last = size
            time.sleep(0.25)
        else:
            raise RuntimeError(f"no output for {out.name}")
    finally:
        proc.kill(); proc.wait(); shutil.rmtree(profile, ignore_errors=True)
    print(f"  {out.relative_to(ROOT)}")


def render(html: str, name: str) -> pathlib.Path:
    page = HERE / "_render" / name
    page.parent.mkdir(exist_ok=True)
    page.write_text(html, encoding="utf-8")
    return page


def png(html: str, out: pathlib.Path, w: int, h: int, scale: int = 1) -> None:
    page = render(html, out.stem + ".html")
    chrome([f"--force-device-scale-factor={scale}", f"--window-size={w},{h}", f"--screenshot={out}", page.as_uri()], out)


def pdf(html: str, out: pathlib.Path) -> None:
    page = render(html, out.stem + ".html")
    chrome(["--no-pdf-header-footer", f"--print-to-pdf={out}", page.as_uri()], out)


# ── favicon: the monogram ──────────────────────────────────────────────────
FAVICON = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{AMBER}"/><text x="32" y="43" text-anchor="middle" font-family="Syne, Manrope, Helvetica, Arial, sans-serif" font-weight="800" font-size="30" letter-spacing="-2" fill="#1a1207">LH</text></svg>'''

# ── OG card ────────────────────────────────────────────────────────────────
def og_html() -> str:
    return f'''<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>
    html,body{{margin:0}} body{{width:1200px;height:630px;position:relative;overflow:hidden;background:{INK};color:{PAPER};
      font-family:"Instrument Sans",Helvetica,Arial,sans-serif}}
    .glow{{position:absolute;right:-200px;top:-260px;width:820px;height:700px;border-radius:50%;background:radial-gradient(closest-side,rgba(230,165,58,.22),transparent 70%)}}
    .mono{{font-family:"JetBrains Mono",monospace;font-size:20px;letter-spacing:.08em;text-transform:uppercase;color:#857b6b}}
    .lh{{position:absolute;left:80px;top:72px;width:78px;height:78px;border-radius:18px;background:{AMBER};color:#1a1207;display:grid;place-items:center;
      font-family:Syne,sans-serif;font-weight:800;font-size:38px;letter-spacing:-2px}}
    .name{{position:absolute;left:180px;top:82px;font-family:Syne,sans-serif;font-weight:800;font-size:34px;letter-spacing:-.5px}}
    .sub{{position:absolute;left:180px;top:124px}}
    h1{{position:absolute;left:80px;top:230px;margin:0;font-family:Syne,sans-serif;font-weight:800;font-size:92px;line-height:.98;letter-spacing:-3px}}
    h1 b{{color:{AMBER};font-weight:800}}
    p{{position:absolute;left:80px;top:430px;margin:0;font-size:26px;color:{PAPER2};max-width:900px;line-height:1.35}}
    .foot{{position:absolute;left:80px;right:80px;bottom:56px;display:flex;justify-content:space-between;font-size:22px}}
    .foot b{{font-weight:600}} .foot span{{color:#857b6b}}
    </style></head><body><div class="glow"></div>
    <div class="lh">LH</div><div class="name">Lamar Haye</div><div class="sub mono">Full-stack developer · Westmoreland, Jamaica</div>
    <h1>I build the<br><b>whole thing.</b></h1>
    <p>iPhone and Android apps, web apps, and the backends, payments and infrastructure under them.</p>
    <div class="foot"><b>cslamar12.github.io</b><span>github.com/csLamar12</span></div>
    </body></html>'''


# ── CV ─────────────────────────────────────────────────────────────────────
def cv_html() -> str:
    featured = [p for p in DATA if p["featured"]] + [p for p in DATA if not p["featured"]]
    picks = featured[:6]
    # Skills counted from the data, same as the site.
    counts: dict[str, int] = {}
    for p in DATA:
        for s in p["stack"]:
            counts[s] = counts.get(s, 0) + 1
    groups = {
        "Mobile": ["React Native", "Expo", "TypeScript", "Zustand", "WebSockets"],
        "Web": ["Next.js", "React", "Tailwind", "SWR", "Streamlit"],
        "Backend": ["Python", "FastAPI", "Flask", "Node.js", "Express", "Celery", "Java 21"],
        "Data": ["MongoDB", "Redis", "MySQL", "SQLAlchemy", "Mongoose"],
        "Payments and identity": ["WiPay", "Stripe Checkout", "Stripe Connect", "JWT (RS256)", "JWT", "bcrypt"],
        "Infrastructure": ["Railway", "Cloudflare", "Cloudflare R2", "Docker", "Google OR-Tools", "Daily.co", "Socket.io", "Pusher"],
    }
    skills = "".join(
        f'<div class="sk"><b>{g}</b><span>{", ".join(s for s in items if counts.get(s))}</span></div>'
        for g, items in groups.items())

    def proj(p):
        links = " · ".join(l["label"] for l in p["links"] if l["url"]) or "private repository"
        return (f'<div class="pj"><div class="pj-h"><b>{p["name"]}</b><span class="mono">{p["years"]} · {p["status"]}</span></div>'
                f'<p>{p["tagline"]}</p><ul>' + "".join(f"<li>{e}</li>" for e in p["engineering"][:(2 if p["featured"] else 1)]) + "</ul>"
                f'<div class="mono small">{", ".join(p["stack"][:7])} · {links}</div></div>')

    return f'''<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>
    @page{{size:A4;margin:0}} *{{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact}}
    html,body{{width:210mm}} body{{font-family:"Instrument Sans",Helvetica,Arial,sans-serif;color:#1a1712;font-size:9.2pt;line-height:1.4;padding:13mm 15mm 13mm}}
    .mono{{font-family:"JetBrains Mono",monospace;font-size:7.4pt;letter-spacing:.06em;text-transform:uppercase;color:#7a7062}}
    .small{{font-size:7pt;text-transform:none;letter-spacing:0;margin-top:3pt}}
    header{{display:grid;grid-template-columns:1fr auto;gap:10mm;align-items:end;padding-bottom:5mm;border-bottom:1.2pt solid #1a1712;margin-bottom:6mm}}
    h1{{font-family:Syne,sans-serif;font-weight:800;font-size:24pt;letter-spacing:-.5pt;line-height:1}}
    .headline{{font-size:10.4pt;color:#5c5347;margin-top:4pt;max-width:120mm}}
    .contact{{text-align:right;font-size:8.6pt;line-height:1.6}} .contact b{{font-weight:600}}
    h2{{font-family:Syne,sans-serif;font-weight:800;font-size:11pt;letter-spacing:-.2pt;margin:6mm 0 3mm;display:flex;align-items:center;gap:6pt}}
    h2::after{{content:"";flex:1;height:.6pt;background:#ddd5c6}}
    .pj{{margin-bottom:4.2mm;break-inside:avoid}} .pj-h{{display:flex;justify-content:space-between;align-items:baseline;gap:8pt}}
    .pj b{{font-weight:600;font-size:10.2pt}} .pj p{{color:#3b342b;margin-top:1pt}}
    .pj ul{{margin:2pt 0 0 11pt;color:#3b342b}} .pj li{{margin-top:1pt}}
    .sk{{display:grid;grid-template-columns:38mm 1fr;gap:6pt;margin-bottom:2pt}} .sk b{{font-weight:600}} .sk span{{color:#3b342b}}
    .xp{{display:grid;grid-template-columns:30mm 1fr;gap:6pt;margin-bottom:3mm}} .xp b{{font-weight:600;display:block}} .xp span{{color:#5c5347}}
    </style></head><body>
    <header><div><h1>{PERSON["name"]}</h1><div class="headline">{PERSON["headline"]}</div></div>
    <div class="contact"><b>{PERSON["email"]}</b><br>{PERSON["github"]}<br>{PERSON["site"]}<br>{PERSON["location"]}</div></header>

    <h2>Experience</h2>
    <div class="xp"><div class="mono">2024 to now</div><div><b>Founder and lead developer, AnchorPoint Systems</b>
      <span>A software studio in Westmoreland building apps, websites and business systems for clients in Jamaica and beyond. I design, build, deploy and run every product below, end to end: mobile and web front ends, FastAPI and Node back ends on MongoDB and Redis, WiPay and Stripe payment integrations, and Cloudflare and Railway infrastructure.</span></div></div>
    <div class="xp"><div class="mono">2022 to 2026</div><div><b>BSc in Computing (Computer Science), University of Technology, Jamaica</b>
      <span>Including NovaScript, a teaching language with its own lexer, parser, interpreter and IDE, built for a programming language analysis course.</span></div></div>

    <h2>Skills, counted from the projects below</h2>{skills}

    <h2>Selected projects</h2>{"".join(proj(p) for p in picks)}
    <p class="mono" style="margin-top:4mm">Full details, screenshots and architecture for every project at {PERSON["site"]}</p>
    </body></html>'''


if __name__ == "__main__":
    (ROOT / "favicon.svg").write_text(FAVICON, encoding="utf-8"); print("  favicon.svg")
    icon = f'<!doctype html><html><head><style>html,body{{margin:0;background:{AMBER}}}body{{width:180px;height:180px;display:grid;place-items:center}}img{{width:180px;height:180px}}</style></head><body><img src="{(ROOT / "favicon.svg").as_uri()}"></body></html>'
    png(icon, ROOT / "apple-touch-icon.png", 180, 180)
    (ROOT / "img").mkdir(exist_ok=True)
    png(og_html(), ROOT / "img" / "og-cover.png", 1200, 630)
    pdf(cv_html(), ROOT / "Lamar-Haye-CV.pdf")
    print("done")
