# OA Coder Pro (AI-Powered Assistant)

OA Coder Pro is an Electron-based, AI-powered desktop assistant designed to help you quickly analyze screenshots, answer coding questions, and transcribe voice inputs in real-time. It seamlessly integrates with Groq (for blazing-fast inference) and falls back to a local Ollama instance when needed.

## Features

- **Voice to Text**: Press a shortcut to record your voice. The app uses Whisper via the Groq API to transcribe your speech into text almost instantly.
- **AI Chat & Problem Solving**: Interact with an AI assistant that is aware of your custom system prompt (`system-prompt.md`) and your personal resume (`resume.md`). Perfect for practicing technical and behavioral interviews.
- **Screenshot Assistant**: Quickly take a screenshot of your screen to copy it to your clipboard for quick sharing or context.
- **Multi-Tab Interface**: 
  - **Webview Tab**: Browse the web seamlessly within the app.
  - **Files Tab**: Access and read local files stored in the `offline-content/` directory.
  - **Chat Tab**: Engage with the AI assistant.
- **Fallback Mechanism**: Primarily uses Groq API for lightning-fast responses, but automatically falls back to a local Ollama instance (running `llama3`) if Groq fails or the API key is missing.
- **Chat Memory**: Your conversation history is saved locally in `chat-memory.json`.
- **Global Keyboard Shortcuts**: Control the app from anywhere without breaking your flow.

## Prerequisites

- **Node.js** (v16 or higher recommended)
- **Ollama** (optional, but required if you want local AI fallback capabilities)
- A **Groq API Key** for fast inference and voice transcription.

## Setup & Configuration

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure your API keys:**
   Open `config.json` in the root directory and ensure it has your API keys and models configured:
   ```json
   {
     "groqApiKey": "YOUR_GROQ_API_KEY",
     "ollamaBaseUrl": "http://localhost:11434",
     "model": "openai/gpt-oss-120b"
   }
   ```

3. **Customize the AI (Optional):**
   - Edit `system-prompt.md` to change the AI's core instructions and behavior.
   - Edit `resume.md` to provide the AI with your personal background context.
   - Place any reference files (code, text, images) in the `offline-content/` folder to access them within the app's Files tab.

## How to Run

Start the application using npm:

```bash
npm start
```
*(Or use `npm run dev` to start Electron in development mode.)*

## Keyboard Shortcuts

The app runs silently in the background and can be triggered via these global shortcuts:

- `Cmd+Shift+A` (or `Ctrl+Shift+A`): Toggle Voice Recording / Mic.
- `Cmd+Shift+S` (or `Ctrl+Shift+S`): Take a screenshot and copy to clipboard.
- `Cmd+Shift+W` (or `Ctrl+Shift+W`): Show or hide the main application window.
- `Cmd+Shift+P` (or `Ctrl+Shift+P`): Toggle side panels.
- `Cmd+Shift+R` (or `Ctrl+Shift+R`): Reset the current process / Clear AI results.
- `Cmd+Shift+1`: Switch to Webview Tab.
- `Cmd+Shift+2`: Switch to Files Tab.
- `Cmd+Shift+3`: Switch to Chat Tab.
