<p align="center">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</p>

<h1 align="center">instagram-bot</h1>

<p align="center">
  <strong>Modular Instagram bot built with Node.js</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-111111?style=for-the-badge" alt="Node.js" />
  <img src="https://img.shields.io/badge/package%20manager-Yarn-111111?style=for-the-badge" alt="Yarn" />
  <img src="https://img.shields.io/badge/platform-Termux%20%7C%20Linux-111111?style=for-the-badge" alt="Termux | Linux" />
</p>

---

## Installation

```bash
apt update && apt upgrade -y
pkg i nodejs -y && pkg i yarn -y && pkg i git -y && pkg i ffmpeg -y
git clone [https://github.com/darling274/instagram-bot.git](https://github.com/darling274/instagram-bot.git)
cd instagram-bot
yarn install
```

## Run

```bash
node .
```

## Structure

| Path | Description |
| :--- | :--- |
| `lib/` | Core utilities and base logic |
| `plugins/` | Modular commands and features |
| `session/` | Saved session files (keep private) |
| `index.js` | Application entry point |
