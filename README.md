<div align="center">

<a href="https://github.com/darling274/instagram-bot">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</a>

<br />

<img src="https://capsule-render.vercel.app/api?type=rect&color=0f172a&height=42&section=header&text=INSTAGRAM%20BOT&fontSize=20&fontColor=f8fafc&animation=fadeIn" alt="instagram-bot header" width="100%" />

<br />

[![Runtime](https://img.shields.io/badge/runtime-Node.js-0f172a?style=for-the-badge&logo=node.js&logoColor=38bdf8)](https://nodejs.org/)
[![Package Manager](https://img.shields.io/badge/package%20manager-Yarn-0f172a?style=for-the-badge&logo=yarn&logoColor=60a5fa)](https://yarnpkg.com/)
[![Platform](https://img.shields.io/badge/platform-Termux%20%7C%20Linux-0f172a?style=for-the-badge&logo=gnubash&logoColor=e2e8f0)](https://termux.dev/)
[![Media](https://img.shields.io/badge/media-FFmpeg-0f172a?style=for-the-badge&logo=ffmpeg&logoColor=a855f7)](https://ffmpeg.org/)
[![License](https://img.shields.io/badge/license-MIT-0f172a?style=for-the-badge)](LICENSE)

<br />

[Installation](#installation) • [Quick Start](#quick-start) • [Project Layout](#project-layout) • [Notes](#notes)

</div>

---

## Installation

```bash
apt update && apt upgrade -y
pkg i nodejs -y && pkg i yarn -y && pkg i git -y && pkg i ffmpeg -y
git clone [https://github.com/darling274/instagram-bot.git](https://github.com/darling274/instagram-bot.git)
cd instagram-bot
yarn install
```

## Quick Start

```bash
node .
```

## Project Layout

| Directory / File | Purpose |
| :--- | :--- |
| `lib/` | Core helpers, socket wrappers, and shared utilities |
| `plugins/` | Modular command handlers and feature extensions |
| `session/` | Persistent account session files (keep out of git) |
| `index.js` | Main entry point loaded by `node .` |

## Notes

- Keep `session/` and any exported credentials private.
- Re-run `yarn install` after pulling upstream updates if dependencies change.

<div align="center">

---

<img src="https://capsule-render.vercel.app/api?type=rect&color=0f172a&height=36&section=footer&text=darling274%2Finstagram-bot&fontSize=14&fontColor=94a3b8" alt="footer" width="100%" />

</div>
