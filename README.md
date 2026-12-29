<div align="center">

<a href="https://github.com/darling274/instagram-bot">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</a>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0f172a&height=110&section=header&text=darling274%20%2F%20instagram-bot&fontSize=24&fontColor=f8fafc&animation=twinkling" alt="animated header" width="100%" />

<br />

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=15&duration=2600&pause=900&color=38BDF8&center=true&vCenter=true&repeat=true&width=660&lines=Modular+Instagram+automation+bot;Termux+%2B+Node.js+%2B+Yarn+%2B+FFmpeg;Plugin+architecture+for+fast+workflows;Session+isolation+and+clean+event+routing" alt="typing animation" />

<br />

[![Runtime](https://img.shields.io/badge/runtime-Node.js-0f172a?style=for-the-badge&logo=node.js&logoColor=38bdf8)](https://nodejs.org/)
[![Package Manager](https://img.shields.io/badge/package%20manager-Yarn-0f172a?style=for-the-badge&logo=yarn&logoColor=60a5fa)](https://yarnpkg.com/)
[![Platform](https://img.shields.io/badge/platform-Termux%20%7C%20Linux-0f172a?style=for-the-badge&logo=gnubash&logoColor=e2e8f0)](https://termux.dev/)
[![Media](https://img.shields.io/badge/media-FFmpeg-0f172a?style=for-the-badge&logo=ffmpeg&logoColor=a855f7)](https://ffmpeg.org/)
[![License](https://img.shields.io/badge/license-MIT-0f172a?style=for-the-badge)](LICENSE)

<br />

<a href="#installation"><img src="https://img.shields.io/badge/Installation-1e293b?style=flat-square&logo=terminal&logoColor=38bdf8" alt="Installation" /></a>
<a href="#quick-start"><img src="https://img.shields.io/badge/Quick%20Start-1e293b?style=flat-square&logo=zap&logoColor=facc15" alt="Quick Start" /></a>
<a href="#project-layout"><img src="https://img.shields.io/badge/Project%20Layout-1e293b?style=flat-square&logo=folder-tree&logoColor=60a5fa" alt="Project Layout" /></a>
<a href="#workflows"><img src="https://img.shields.io/badge/Workflows-1e293b?style=flat-square&logo=git-branch&logoColor=a855f7" alt="Workflows" /></a>
<a href="#security--notes"><img src="https://img.shields.io/badge/Security-1e293b?style=flat-square&logo=shield&logoColor=34d399" alt="Security" /></a>

</div>

---

## <img src="https://skillicons.dev/icons?i=bash" width="22" align="absmiddle" /> Installation

```bash
apt update && apt upgrade -y
pkg i nodejs -y && pkg i yarn -y && pkg i git -y && pkg i ffmpeg -y
git clone [https://github.com/darling274/instagram-bot.git](https://github.com/darling274/instagram-bot.git)
cd instagram-bot
yarn install
```

## <img src="https://skillicons.dev/icons?i=nodejs" width="22" align="absmiddle" /> Quick Start

```bash
node .
```

## <img src="https://skillicons.dev/icons?i=github" width="22" align="absmiddle" /> Project Layout

| Path | Role | Details |
| :--- | :--- | :--- |
| `lib/` | Core layer | Socket helpers, shared utilities, and internal wrappers |
| `plugins/` | Extensions | Modular command handlers and feature scripts |
| `session/` | Auth state | Persistent account session files (keep out of git) |
| `index.js` | Entry point | Bootstraps runtime and loads modules via `node .` |
| `package.json` | Manifest | Dependency declarations and project metadata |

## <img src="https://skillicons.dev/icons?i=git" width="22" align="absmiddle" /> Workflows

### Update & Sync

```bash
git pull origin main
yarn install
node .
```

### Clean Session Reset

```bash
rm -rf session/*
node .
```

### Stack Overview

| Component | Icon | Responsibility |
| :--- | :---: | :--- |
| Runtime | <img src="https://skillicons.dev/icons?i=nodejs" width="20" /> | Executes bot entry point and async event handlers |
| Packages | <img src="https://skillicons.dev/icons?i=npm" width="20" /> / Yarn | Installs and resolves Node.js dependencies |
| Media | <img src="https://skillicons.dev/icons?i=ffmpeg" width="20" /> | Audio, video, and format processing support |
| Version Control | <img src="https://skillicons.dev/icons?i=git" width="20" /> | Cloning, branching, and upstream updates |

## <img src="https://skillicons.dev/icons?i=linux" width="22" align="absmiddle" /> Security & Notes

- Keep `session/` and any exported credentials private; never commit them to public repositories.
- Re-run `yarn install` after pulling upstream updates if dependencies change.
- Use dedicated test accounts and keep request pacing conservative to reduce restrictions.

<div align="center">

---

<img src="https://capsule-render.vercel.app/api?type=wave&color=0f172a&height=85&section=footer&animation=twinkling" alt="animated footer" width="100%" />

</div>
