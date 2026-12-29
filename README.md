<p align="center">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</p>

# instagram-bot

Modular Instagram bot with `lib/`, `plugins/`, `session/`, and `index.js`.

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

- `lib/` — core utilities and logic
- `plugins/` — commands and modules
- `session/` — session files (do not upload to GitHub)
- `index.js` — entry point
