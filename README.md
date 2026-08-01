# OA Coder Pro (AI-Powered Overlay Assistant)

OA Coder Pro is a stealthy, Electron-based desktop assistant designed for real-time AI guidance, code analysis, voice transcription, and reference document viewing. It operates as a floating, non-activating macOS overlay panel with built-in screen capture protection and proctoring event neutralization.

---

## Key Features

### 🛡️ Stealth & Screen Share Protection
- **Screen Capture Protection**: Employs `setContentProtection(true)` to hide the application window completely from screen-sharing tools (Zoom, Microsoft Teams, Google Meet, Discord, and OBS).
- **Protected DOM Dropdowns**: Replaces native OS `<select>` elements with custom HTML/CSS components so dropdown picker menus remain 100% invisible on screen shares.

### 🚫 Proctoring & Focus Neutralization (Zero Tab Switch Warnings)
- **Non-Activating macOS Panel (`app.dock.hide()`)**: Runs as an un-docked floating accessory overlay.
- **`showInactive()` Window Management**: Displays and allows interaction with the overlay without stealing OS focus from your underlying browser (Brave, Chrome, Safari, etc.).
- **Event Suppression**: Neutralizes `window.onblur`, `document.onvisibilitychange`, `focusin`, `focusout`, `focus`, and `blur` events. `document.hasFocus()` is locked to `true` and `document.visibilityState` is locked to `'visible'`, preventing assessment portals from triggering tab switch warnings.

### 🖥️ Dynamic Display Pinning & Resized Geometry Preservation
- **Active Monitor Anchor**: Automatically detects your mouse cursor location (`screen.getCursorScreenPoint()`) and anchors the overlay window onto your active monitor.
- **Preserved Window Dimensions**: Preserves custom resized width and height without expanding back to full screen when taking screenshots or toggling visibility.
- **Responsive Layout**: Automatically suppresses multi-panel split view on smaller screens/windows (width ≤ 1000px) and presents clean, single full-width tabs.

### 🎙️ Real-Time Voice Transcription & Dual AI Engine
- **Instant Whisper Transcription**: Press `Cmd+Shift+A` to record your microphone audio, transcribed instantly via Groq's Whisper API (`whisper-large-v3-turbo`).
- **Groq API + Ollama Fallback**: Powered by Groq (`llama-3.3-70b-versatile`) for sub-second responses, with automatic fallback to a local Ollama instance (`llama3`) if offline.
- **Context-Aware Persona**: Reads your custom system prompt (`system-prompt.md`) and personal background (`resume.md`).

---

## Multi-Tab Interface

The app features 3 distinct quick-access panels:

| Tab | Name | Description |
|---|---|---|
| **T1** | **Webview** | Embedded browser tab supporting AI services (OpenAI, DeepSeek, Google AI, Claude, Perplexity). |
| **T2** | **Static Files** | Offline document & HTML viewer for reference files stored in `offline-content/`. |
| **T3** | **Chat** | Local AI Chat interface with Markdown rendering and persistent chat memory (`chat-memory.json`). |

---

## Keyboard Shortcuts

Control the assistant globally without breaking your coding or browsing flow:

| Shortcut | Action |
|---|---|
| **`Cmd + Shift + W`** (or `Ctrl+Shift+W`) | Toggle Show/Hide application window on active monitor. |
| **`Cmd + Shift + 1`** (or `Ctrl+Shift+1`) | Cycle view modes: **All 3 Split View** → **T1 Only** → **T2 Only** → **T3 Only** → **All 3**. |
| **`Cmd + Shift + {`** (or `Cmd+Shift+[`) | Move / Nudge window **Left** by 50px. |
| **`Cmd + Shift + }`** (or `Cmd+Shift+]`) | Move / Nudge window **Right** by 50px. |
| **`Cmd + Shift + A`** (or `Ctrl+Shift+A`) | Toggle Voice Recording & Mic Transcription. |
| **`Cmd + Shift + S`** (or `Ctrl+Shift+S`) | Take full desktop screenshot & copy image to clipboard. |
| **`Cmd + Shift + P`** (or `Ctrl+Shift+P`) | Toggle side panels container. |
| **`Cmd + Shift + R`** (or `Ctrl+Shift+R`) | Reset current process / clear AI chat. |

---

## Setup & Installation

### 1. Prerequisites
- **Node.js** (v16 or higher)
- **Groq API Key** (for fast inference & voice transcription)
- **Ollama** *(Optional: for offline local AI fallback)*

### 2. Install Dependencies
```bash
npm install
```

### 3. Configuration
Edit `config.json` in the root directory with your API keys and preferred models:

```json
{
  "groqApiKey": "YOUR_GROQ_API_KEY_HERE",
  "groqApiUrl": "https://api.groq.com/openai/v1/chat/completions",
  "groqAudioApiUrl": "https://api.groq.com/openai/v1/audio/transcriptions",
  "model": "llama-3.3-70b-versatile",
  "audioModel": "whisper-large-v3-turbo",
  "ollamaBaseUrl": "http://localhost:11434",
  "fallbackModel": "llama3"
}
```

### 4. Personalize AI Persona (Optional)
- Edit `system-prompt.md` to customize core AI system instructions.
- Edit `resume.md` to add your experience, skills, and resume details.
- Add local `.html`, `.txt`, `.js`, or `.md` reference files to `offline-content/` to access them in the **T2 (Files)** tab.

---

## How to Run

Launch the desktop application:

```bash
npm start
```

For development mode:
```bash
npm run dev
```

---

## License

MIT License. Designed for personal productivity and AI pair programming.
