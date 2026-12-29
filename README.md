<div align="center">

<a href="https://github.com/darling274/instagram-bot">
  <img src="https://i.postimg.cc/mgnp0kq2/af3a84bc-bb94-428d-a563-3cd656d57d95.jpg" alt="instagram-bot banner" width="100%" />
</a>

<img src="https://capsule-render.vercel.app/api?type=waving&color=090d16&height=120&section=header&text=darling274%20%2F%20instagram-bot&fontSize=26&fontColor=f8fafc&animation=twinkling" alt="animated header" width="100%" />

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=15&duration=2400&pause=800&color=38BDF8&center=true&vCenter=true&repeat=true&width=720&lines=Modular+Instagram+automation+bot;Termux+%2B+Node.js+%2B+Yarn+%2B+FFmpeg;Plugin-driven+event+architecture;Isolated+sessions+%26+clean+workflows" alt="typing animation" />

<br />

[![Runtime](https://img.shields.io/badge/runtime-Node.js-090d16?style=for-the-badge&logo=node.js&logoColor=38bdf8)](https://nodejs.org/)
[![Package Manager](https://img.shields.io/badge/packages-Yarn-090d16?style=for-the-badge&logo=yarn&logoColor=60a5fa)](https://yarnpkg.com/)
[![Platform](https://img.shields.io/badge/env-Termux%20%7C%20Linux-090d16?style=for-the-badge&logo=gnubash&logoColor=e2e8f0)](https://termux.dev/)
[![Media](https://img.shields.io/badge/media-FFmpeg-090d16?style=for-the-badge&logo=ffmpeg&logoColor=a855f7)](https://ffmpeg.org/)
[![Repo](https://img.shields.io/badge/repo-darling274%2Finstagram--bot-090d16?style=for-the-badge&logo=github&logoColor=f8fafc)](https://github.com/darling274/instagram-bot)
[![License](https://img.shields.io/badge/license-MIT-090d16?style=for-the-badge)](LICENSE)

<br />

<a href="#installation"><img src="https://img.shields.io/badge/01.%20Installation-111827?style=flat-square&logo=terminal&logoColor=38bdf8" alt="Installation" /></a>
<a href="#quick-start"><img src="https://img.shields.io/badge/02.%20Quick%20Start-111827?style=flat-square&logo=zap&logoColor=facc15" alt="Quick Start" /></a>
<a href="#architecture"><img src="https://img.shields.io/badge/03.%20Architecture-111827?style=flat-square&logo=folder-tree&logoColor=60a5fa" alt="Architecture" /></a>
<a href="#operations"><img src="https://img.shields.io/badge/04.%20Operations-111827?style=flat-square&logo=git-branch&logoColor=a855f7" alt="Operations" /></a>
<a href="#troubleshooting"><img src="https://img.shields.io/badge/05.%20Troubleshooting-111827?style=flat-square&logo=wrench&logoColor=fb923c" alt="Troubleshooting" /></a>
<a href="#security"><img src="https://img.shields.io/badge/06.%20Security-111827?style=flat-square&logo=shield&logoColor=34d399" alt="Security" /></a>

</div>

---

## <img src="https://skillicons.dev/icons?i=bash" width="24" align="absmiddle" /> Installation

```bash
apt update && apt upgrade -y
pkg i nodejs -y && pkg i yarn -y && pkg i git -y && pkg i ffmpeg -y
git clone [https://github.com/darling274/instagram-bot.git](https://github.com/darling274/instagram-bot.git)
cd instagram-bot
yarn install
```

<details>
<summary><strong>Step-by-step verification</strong></summary>

```bash
node -v
yarn -v
git -v
ffmpeg -version | head -n 1
```

</details>

---

## <img src="https://skillicons.dev/icons?i=nodejs" width="24" align="absmiddle" /> Quick Start

```bash
node .
```

<details>
<summary><strong>Foreground vs. background execution</strong></summary>

```bash
# Foreground (live logs)
node .

# Background session with tmux (if installed)
tmux new -s igbot "node ."
```

</details>

---

## <img src="https://skillicons.dev/icons?i=github" width="24" align="absmiddle" /> Architecture

```text
instagram-bot/
├── index.js        # Entry point invoked by `node .`
├── package.json    # Dependencies and metadata
├── lib/            # Core utilities, socket helpers, shared logic
├── plugins/        # Modular commands and feature handlers
└── session/        # Account session state (keep private)
```

| Module | Icon | Role | Responsibilities |
| :--- | :---: | :--- | :--- |
| `lib/` | <img src="https://skillicons.dev/icons?i=js" width="20" /> | Core layer | Connection helpers, parsers, shared utilities |
| `plugins/` | <img src="https://skillicons.dev/icons?i=npm" width="20" /> | Feature layer | Command routing, handlers, modular extensions |
| `session/` | <img src="https://skillicons.dev/icons?i=linux" width="20" /> | State layer | Persisted auth/session artifacts per account |
| `index.js` | <img src="https://skillicons.dev/icons?i=nodejs" width="20" /> | Bootstrap | Loads config, wires events, starts runtime |

---

## <img src="https://skillicons.dev/icons?i=git" width="24" align="absmiddle" /> Operations

### Update & Sync

```bash
git pull origin main
yarn install
node .
```

### Reset Session State

```bash
rm -rf session/*
node .
```

### Dependency Refresh

```bash
yarn cache clean
yarn install --network-timeout 100000
```

### Stack Matrix

| Component | Icon | Tool | Purpose |
| :--- | :---: | :--- | :--- |
| Runtime | <img src="https://skillicons.dev/icons?i=nodejs" width="20" /> | Node.js | Executes entry point and async event loop |
| Package Manager | <img src="https://skillicons.dev/icons?i=npm" width="20" /> | Yarn | Installs and locks project packages |
| Media Pipeline | <img src="https://skillicons.dev/icons?i=ffmpeg" width="20" /> | FFmpeg | Media encoding, transcoding, and prep |
| Source Control | <img src="https://skillicons.dev/icons?i=git" width="20" /> | Git | Cloning, diffs, and upstream updates |

---

## <img src="https://skillicons.dev/icons?i=vscode" width="24" align="absmiddle" /> Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `pkg: command not found` | Not inside Termux | Run on Termux or use your distro package manager |
| `yarn: command not found` | Missing Yarn binary | Run `pkg i yarn -y` |
| `ffmpeg: command not found` | Missing FFmpeg binary | Run `pkg i ffmpeg -y` |
| Auth/session errors | Stale or corrupted state | Clear `session/*` and re-authenticate |

---

## <img src="https://skillicons.dev/icons?i=linux" width="24" align="absmiddle" /> Security

- Never commit `session/`, tokens, cookies, or credentials to Git.
- Keep `session/` listed in `.gitignore`.
- Use dedicated test accounts and avoid aggressive request bursts.

<div align="center">

---

<img src="https://capsule-render.vercel.app/api?type=wave&color=090d16&height=95&section=footer&animation=twinkling" alt="animated footer" width="100%" />

`darling274/instagram-bot` • MIT License

</div>
