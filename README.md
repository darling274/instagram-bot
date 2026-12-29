<div align="center">

<a href="https://github.com/darling274/instagram-bot">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</a>

# `instagram-bot`

**Modular Instagram automation bot with a plugin architecture**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-0f172a?style=for-the-badge&logo=node.js&logoColor=38bdf8)](https://nodejs.org/)
[![Yarn](https://img.shields.io/badge/Yarn-Package%20Manager-0f172a?style=for-the-badge&logo=yarn&logoColor=60a5fa)](https://yarnpkg.com/)
[![Termux](https://img.shields.io/badge/Termux-Ready-0f172a?style=for-the-badge&logo=gnubash&logoColor=e2e8f0)](https://termux.dev/)
[![License](https://img.shields.io/badge/License-MIT-0f172a?style=for-the-badge)](LICENSE)

---

[Installation](#installation) • [Quick Start](#quick-start) • [Project Layout](#project-layout) • [Notes](#notes)

</div>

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

`darling274/instagram-bot`

</div>
