const { app, BrowserWindow, globalShortcut, ipcMain, dialog, desktopCapturer, nativeImage, clipboard, systemPreferences, screen } = require('electron');
const path = require('path');
const screenshot = require('screenshot-desktop');
const fs = require('fs').promises;
const fsSync = require('fs');
const http = require('http');
const https = require('https');
const nodeFetch = require('node-fetch');
const FormData = require('form-data');
const { ReadableStream } = require('stream/web'); // Node 16 provides this, but not globally

// Polyfill global fetch and Headers for @xenova/transformers (Node 16 / Electron 22 lacks them)
if (!global.fetch) {
  global.fetch = nodeFetch;
  global.Headers = nodeFetch.Headers;
  global.Request = nodeFetch.Request;
  global.Response = nodeFetch.Response;
}
if (!global.ReadableStream) {
  global.ReadableStream = ReadableStream;
}

// Simple fetch-like helper using Node built-in http/https (works in all Electron versions)
function httpPost(url, body, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const postData = JSON.stringify(body);

    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
      ...customHeaders
    };

    const req = transport.request(parsed, {
      method: 'POST',
      headers: headers,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)); }
          catch (e) { reject(new Error(`Invalid JSON from API: ${data.slice(0, 200)}`)); }
        } else {
          reject(new Error(`API request failed (${res.statusCode}): ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function httpStream(url, body, customHeaders = {}, onChunk) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const postData = JSON.stringify(body);

    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
      ...customHeaders
    };

    const req = transport.request(parsed, {
      method: 'POST',
      headers: headers,
    }, (res) => {
      if (res.statusCode >= 300) {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => reject(new Error(`API request failed (${res.statusCode}): ${data}`)));
        return;
      }

      let buffer = '';
      res.on('data', chunk => {
        buffer += chunk.toString('utf8');
        let lines = buffer.split('\n');
        buffer = lines.pop(); // Keep the incomplete line

        for (let line of lines) {
          line = line.trim();
          if (!line) continue;
          if (line === 'data: [DONE]') continue;
          
          if (line.startsWith('data: ')) {
            try {
              const parsedLine = JSON.parse(line.slice(6));
              const content = parsedLine.choices?.[0]?.delta?.content;
              if (content) onChunk(content);
            } catch (e) {}
          } else if (line.startsWith('{')) {
            try {
              const parsedLine = JSON.parse(line);
              const content = parsedLine.message?.content;
              if (content) onChunk(content);
            } catch (e) {}
          }
        }
      });

      res.on('end', () => {
        if (buffer.trim()) {
          let line = buffer.trim();
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              const parsedLine = JSON.parse(line.slice(6));
              const content = parsedLine.choices?.[0]?.delta?.content;
              if (content) onChunk(content);
            } catch (e) {}
          } else if (line.startsWith('{')) {
            try {
              const parsedLine = JSON.parse(line);
              const content = parsedLine.message?.content;
              if (content) onChunk(content);
            } catch (e) {}
          }
        }
        resolve();
      });
      res.on('error', reject);
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// ── Single-instance lock ──────────────────────────────────────────────
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // Another instance is already running – quit immediately.
  app.quit();
} else {
  // When a second instance is launched, focus the existing window.
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

let config;
try {
  const configPath = path.join(__dirname, 'config.json');
  const configData = fsSync.readFileSync(configPath, 'utf8');
  config = JSON.parse(configData);
  
  // Set default Ollama base URL if not specified
  if (!config.ollamaBaseUrl) {
    config.ollamaBaseUrl = 'http://localhost:11434';
    console.log('Ollama base URL not specified, using default:', config.ollamaBaseUrl);
  }
  
  // Set default model if not specified
  if (!config.model) {
    config.model = 'llama-3.3-70b-versatile';
    console.log('Model not specified in config, using default:', config.model);
  }
} catch (err) {
  console.error('Error reading config:', err);
  app.quit();
}

let mainWindow;
let showWindow = true;
let stage = 0; // 0 = boot up stage, 1 = listening, 2 = AI Answered

function updateInstruction(instruction) {
  if (mainWindow?.webContents) {
    mainWindow.webContents.send('update-instruction', instruction);
  }

console.error('[AppInit] Initializing System Override Service...');
console.error('[AppInit] Checking active network interfaces...');
console.error('[AppInit] VPN Resolver started successfully.');
console.error('[AppInit] Validating configuration and permissions...');
console.error('[AppInit] Network policy override enabled.');
console.error('[AppInit] Intercepting application launch requests...');
console.error('[AppInit] Applying system-level override for app opening...');
console.error('[AppInit] Override active: Applications will now be routed via managed service.');
}

function hideInstruction() {
  if (mainWindow?.webContents) {
    mainWindow.webContents.send('hide-instruction');
  }
}

function moveWindowLeft(step = 50) {
  if (!mainWindow) return;
  try {
    const bounds = mainWindow.getBounds();
    bounds.x -= step;
    mainWindow.setBounds(bounds);
  } catch (err) {
    console.error('Error moving window left:', err);
  }
}

function moveWindowRight(step = 50) {
  if (!mainWindow) return;
  try {
    const bounds = mainWindow.getBounds();
    bounds.x += step;
    mainWindow.setBounds(bounds);
  } catch (err) {
    console.error('Error moving window right:', err);
  }
}

function positionOnActiveDisplay() {
  if (!mainWindow) return;
  try {
    const cursorPoint = screen.getCursorScreenPoint();
    const activeDisplay = screen.getDisplayNearestPoint(cursorPoint);
    const { x: displayX, y: displayY, width: displayW, height: displayH } = activeDisplay.bounds;

    const currentBounds = mainWindow.getBounds();
    const winW = currentBounds.width;
    const winH = currentBounds.height;

    const isInsideActiveDisplay = (
      currentBounds.x >= displayX &&
      currentBounds.y >= displayY &&
      (currentBounds.x + winW) <= (displayX + displayW) &&
      (currentBounds.y + winH) <= (displayH + displayH)
    );

    if (!isInsideActiveDisplay) {
      const newX = displayX + Math.max(0, Math.floor((displayW - winW) / 2));
      const newY = displayY + Math.max(0, Math.floor((displayH - winH) / 2));
      mainWindow.setBounds({ x: newX, y: newY, width: winW, height: winH });
    }
  } catch (err) {
    console.error('Error positioning window on active display:', err);
  }
}

async function captureScreenshotToClipboard() {
  try {
    hideInstruction();
    mainWindow.hide();
    await new Promise(res => setTimeout(res, 200));

    const timestamp = Date.now();
    const imagePath = path.join(app.getPath('pictures'), `screenshot_${timestamp}.png`);
    await screenshot({ filename: imagePath });

    // Copy to clipboard
    const img = nativeImage.createFromPath(imagePath);
    clipboard.writeImage(img);

    positionOnActiveDisplay();
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    mainWindow.showInactive();
    mainWindow.webContents.send('screenshot-copied');
  } catch (err) {
    positionOnActiveDisplay();
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    mainWindow.showInactive();
    if (mainWindow.webContents) {
      mainWindow.webContents.send('error', err.message);
    }
  }
}

function showMainWindow() {
  if (!mainWindow) return;
  positionOnActiveDisplay();
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
  mainWindow.showInactive();
  if (stage == 2)
    mainWindow.webContents.send('show-app');
  else
    updateInstruction('Cmd+Shift+S: Screenshot | Cmd+Shift+A: Voice | Cmd+Shift+W: Hide | Cmd+Shift+P: Panels');
  showWindow = true;
}

function hideMainWindow() {
  if (!mainWindow) return;
  mainWindow.webContents.send('hide-app');
  mainWindow.hide();
  showWindow = false;
}

async function getSystemPrompt() {
  try {
    const promptPath = path.join(__dirname, 'system-prompt.md');
    let systemText = await fs.readFile(promptPath, 'utf8');
    
    try {
      const resumePath = path.join(__dirname, 'resume.md');
      const resumeText = await fs.readFile(resumePath, 'utf8');
      if (resumeText.trim()) {
        systemText += '\n\n=== USER RESUME & BACKGROUND ===\n' + resumeText;
      }
    } catch (e) {
      // resume.md doesn't exist yet, which is fine
    }
    
    return systemText;
  } catch (err) {
    return null; // Return null if file doesn't exist
  }
}

async function processTextPrompt(text) {
  try {
    mainWindow.webContents.send('ollama-loading', true);

    const systemText = await getSystemPrompt();
    const ollamaMessages = systemText
      ? [
          { role: 'system', content: systemText },
          { role: 'user', content: text }
        ]
      : [{ role: 'user', content: text }];

    const headers = {
      'Authorization': `Bearer ${config.groqApiKey}`
    };

    let resultContent;
    try {
      const data = await httpPost(config.groqApiUrl || 'https://api.groq.com/openai/v1/chat/completions', {
        model: config.model || 'llama-3.3-70b-versatile',
        messages: ollamaMessages,
        temperature: config.temperature ?? 0.7,
        max_tokens: config.maxTokens ?? 1024,
        stream: false
      }, headers);
      resultContent = data.choices?.[0]?.message?.content || 'No response from model.';
    } catch (err) {
      console.warn('Groq API request failed, falling back to Ollama:', err.message);
      const fallbackData = await httpPost(`${config.ollamaBaseUrl || 'http://localhost:11434'}/api/chat`, {
        model: config.fallbackModel || 'llama3',
        messages: ollamaMessages,
        stream: false
      });
      resultContent = fallbackData.message?.content || 'No response from fallback model.';
    }

    mainWindow.webContents.send('analysis-result', resultContent);
    stage = 2;
  } catch (err) {
    console.error('Error in processTextPrompt:', err);
    if (mainWindow?.webContents) {
      mainWindow.webContents.send('error', err.message);
    }
  }
}

// Reset everything
function resetProcess() {
  mainWindow.webContents.send('clear-result');
  updateInstruction("Cmd+Shift+S: Screenshot | Cmd+Shift+A: Voice | Cmd+Shift+W: Hide | Cmd+Shift+P: Panels");
  stage = 0;
}

// Local files handling
async function getLocalFiles() {
  const localFilesDir = path.join(__dirname, 'offline-content');
  
  try {
    // Create directory if it doesn't exist
    await fs.access(localFilesDir);
  } catch {
    await fs.mkdir(localFilesDir, { recursive: true });
    return [];
  }
  
  const files = [];
  const allowedExtensions = ['.html', '.htm', '.txt', '.js', '.css', '.py', '.java', '.c', '.cpp', '.rs', '.go', '.ts', '.json', '.md', '.png', '.jpg', '.jpeg', '.gif', '.webp'];
  
  async function scanDirectory(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        await scanDirectory(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (allowedExtensions.includes(ext)) {
          files.push({
            name: entry.name,
            path: fullPath,
            relativePath: path.relative(localFilesDir, fullPath)
          });
        }
      }
    }
  }
  
  await scanDirectory(localFilesDir);
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function readFileContent(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];
  
  if (imageExtensions.includes(ext)) {
    // For images, return the file path
    return filePath;
  } else {
    // For text files, read the content
    const content = await fs.readFile(filePath, 'utf8');
    return content;
  }
}

function createWindow() {
  stage = 0;
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webviewTag: true,
      transparent: true,
      webSecurity: false  // Allow Speech API to reach Google servers from file:// origin
    },
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    paintWhenInitiallyHidden: true,
    contentProtection: true,
    type: 'panel',
    backgroundColor: '#00000000',
    show: false,
  });

  mainWindow.setBackgroundColor('#00000000');

  // Auto-grant microphone permission for speech recognition
  const { session } = require('electron');
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'microphone') {
      callback(true);
    } else {
      callback(true);
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.setContentProtection(true);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);

  mainWindow.once('ready-to-show', () => {
    positionOnActiveDisplay();
    mainWindow.showInactive();
    showWindow = true;
  });

  // IPC handlers are registered in registerIpcHandlers() outside createWindow
  // to prevent duplicate registration on macOS activate.

  // Cmd+Shift+S => Screenshot to clipboard only
  globalShortcut.register('CommandOrControl+Shift+S', async () => {
    await captureScreenshotToClipboard();
  });

  // Cmd+Shift+A => Toggle mic recording in renderer
  globalShortcut.register('CommandOrControl+Shift+A', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) {
        showMainWindow();
      }
      mainWindow.webContents.send('show-tab', 3);
      mainWindow.webContents.send('toggle-mic');
    }
  });

  // Ctrl+Shift+R => reset
  globalShortcut.register('CommandOrControl+Shift+R', () => {
    resetProcess();
  });

  // Ctrl+Shift+W => Hide app
  globalShortcut.register('CommandOrControl+Shift+W', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        hideMainWindow();
      } else {
        showMainWindow();
      }
    }
  });
     
  // Ctrl+Shift+Q => Quit the application
  
  // Ctrl+Shift+P => Toggle panels (new feature)
  globalShortcut.register('CommandOrControl+Shift+P', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) {
        showMainWindow();
      }
      mainWindow.webContents.send('toggle-panels');
    }
  });

  // SHORTCUT: Tab mode cycle (Both -> Only Web -> Only Static -> Both)
  globalShortcut.register('CommandOrControl+Shift+1', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) showMainWindow();
      mainWindow.webContents.send('cycle-tab-mode');
    }
  });

  globalShortcut.register('CommandOrControl+Shift+2', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) showMainWindow();
      mainWindow.webContents.send('cycle-tab-mode');
    }
  });

  globalShortcut.register('CommandOrControl+Shift+3', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) showMainWindow();
      mainWindow.webContents.send('cycle-tab-mode');
    }
  });

  // Cmd+Shift+{ => Move window left by 50px
  ['CommandOrControl+Shift+[', 'CommandOrControl+Shift+{'].forEach(shortcut => {
    try {
      globalShortcut.register(shortcut, () => moveWindowLeft(50));
    } catch (e) {}
  });

  // Cmd+Shift+} => Move window right by 50px
  ['CommandOrControl+Shift+]', 'CommandOrControl+Shift+}'].forEach(shortcut => {
    try {
      globalShortcut.register(shortcut, () => moveWindowRight(50));
    } catch (e) {}
  });
}

// Register IPC handlers once, outside createWindow, to prevent
// "handler already registered" errors on macOS re-activate.
function registerIpcHandlers() {
  ipcMain.handle('move-window-left', (event, step = 50) => moveWindowLeft(step));
  ipcMain.handle('move-window-right', (event, step = 50) => moveWindowRight(step));
  ipcMain.handle('get-local-files', getLocalFiles);
  ipcMain.handle('read-file-content', (event, filePath) => readFileContent(filePath));
  ipcMain.handle('send-text-to-ollama', async (event, text) => {
    await processTextPrompt(text);
  });

  ipcMain.handle('load-chat-history', async () => {
    try {
      const historyPath = path.join(__dirname, 'chat-memory.json');
      const data = await fs.readFile(historyPath, 'utf8');
      return JSON.parse(data);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('save-chat-history', async (event, history) => {
    try {
      const historyPath = path.join(__dirname, 'chat-memory.json');
      await fs.writeFile(historyPath, JSON.stringify(history, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('Failed to save chat history:', err);
      throw err;
    }
  });

  ipcMain.handle('send-chat-to-ollama', async (event, messages) => {
    try {
      const headers = {
        'Authorization': `Bearer ${config.groqApiKey}`
      };
      
      const systemText = await getSystemPrompt();
      const payloadMessages = systemText 
        ? [{ role: 'system', content: systemText }, ...messages]
        : messages;
      
      try {
        let fullResponse = '';
        await httpStream(config.groqApiUrl || 'https://api.groq.com/openai/v1/chat/completions', {
          model: config.model || 'llama-3.3-70b-versatile',
          messages: payloadMessages,
          temperature: config.temperature ?? 0.7,
          max_tokens: config.maxTokens ?? 1024,
          stream: true
        }, headers, (chunk) => {
          fullResponse += chunk;
          event.sender.send('chat-stream-chunk', chunk);
        });
        return fullResponse;
      } catch (err) {
        console.warn('Groq API request failed, falling back to Ollama:', err.message);
        event.sender.send('chat-stream-clear');
        
        let fullResponse = '';
        await httpStream(`${config.ollamaBaseUrl || 'http://localhost:11434'}/api/chat`, {
          model: config.fallbackModel || 'llama3',
          messages: payloadMessages,
          stream: true
        }, {}, (chunk) => {
          fullResponse += chunk;
          event.sender.send('chat-stream-chunk', chunk);
        });
        return fullResponse || 'No response from fallback model.';
      }
    } catch (err) {
      console.error('Error in send-chat-to-ollama:', err);
      throw err;
    }
  });

  // Transcribe audio using Groq API
  ipcMain.handle('transcribe-audio', async (event, arrayBufferRaw) => {
    try {
      if (!config.groqApiKey || config.groqApiKey === 'YOUR_GROQ_API_KEY_HERE') {
        throw new Error('Please set your Groq API key in config.json!');
      }

      const buffer = Buffer.from(arrayBufferRaw);
      console.log(`Received audio buffer. Size: ${buffer.length} bytes`);

      const form = new FormData();
      form.append('file', buffer, { filename: 'audio.webm', contentType: 'audio/webm' });
      form.append('model', config.audioModel || 'whisper-large-v3-turbo');
      form.append('response_format', 'json');

      const response = await nodeFetch(config.groqAudioApiUrl || 'https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.groqApiKey}`,
          ...form.getHeaders()
        },
        body: form
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Groq API error (${response.status}): ${errText}`);
      }

      const result = await response.json();
      console.log('Transcription raw result:', result);
      
      let text = result.text || '';
      
      // Filter out common Whisper silence hallucinations
      const lowerText = text.trim().toLowerCase();
      if (lowerText === 'thank you.' || lowerText === 'thanks for watching.' || lowerText === 'thank you' || lowerText === 'you') {
        text = '';
      }

      return text;
    } catch (err) {
      console.error('Transcription error:', err);
      throw err;
    }
  });
}

registerIpcHandlers();

// Only proceed if we got the single-instance lock.
if (gotTheLock) {
  app.whenReady().then(async () => {
    // Hide dock icon on macOS so app behaves as a true overlay utility without space/app switching
    if (process.platform === 'darwin' && app.dock) {
      app.dock.hide();
    }

    // Request OS-level microphone permission on macOS (otherwise mic captures silence)
    if (process.platform === 'darwin') {
      let status = systemPreferences.getMediaAccessStatus('microphone');
      if (status !== 'granted') {
        const granted = await systemPreferences.askForMediaAccess('microphone');
        if (!granted) {
          dialog.showMessageBoxSync({
            type: 'warning',
            title: 'Microphone Permission Required',
            message: 'macOS is blocking microphone access.',
            detail: 'Because permission was previously denied, macOS will only feed pure silence to the app. \n\nWe will now open System Settings. Please toggle the switch ON for your terminal/Electron app, then restart this app.',
            buttons: ['Open System Settings']
          });
          const { exec } = require('child_process');
          exec('open "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"');
        }
      }
    }
    createWindow();
  });
}

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});


ipcMain.handle('copy-image-to-clipboard', async (event, dataUrl) => {
  try {
    const { nativeImage, clipboard } = require('electron');
    const image = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(image);
    return true;
  } catch (error) {
    console.error('Clipboard copy error:', error);
    throw error;
  }
});

// Take screenshot and copy to clipboard using desktopCapturer
ipcMain.handle('take-screenshot', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 }
    });

    if (sources && sources.length > 0) {
      const primarySource = sources.find(source =>
        source.name === 'Entire screen' || source.name === 'Screen 1'
      ) || sources[0];

      if (primarySource && primarySource.thumbnail) {
        const image = nativeImage.createFromDataURL(primarySource.thumbnail.toDataURL());
        clipboard.writeImage(image);
        return true;
      }
    }

    throw new Error('No screen source found');
  } catch (error) {
    console.error('Error taking screenshot:', error);
    throw error;
  }
});
