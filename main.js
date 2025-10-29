const { app, BrowserWindow, globalShortcut, ipcMain, dialog } = require('electron');
const path = require('path');
const screenshot = require('screenshot-desktop');
const fs = require('fs').promises;
const fsSync = require('fs');
const { OpenAI } = require('openai');

let config;
try {
  const configPath = path.join(__dirname, 'config.json');
  const configData = fsSync.readFileSync(configPath, 'utf8');
  config = JSON.parse(configData);
  
  if (!config.apiKey) {
    throw new Error("API key is missing in config.json");
  }
  
  // Set default model if not specified
  if (!config.model) {
    config.model = "gpt-4o-mini";
    console.log("Model not specified in config, using default:", config.model);
  }
} catch (err) {
  console.error("Error reading config:", err);
  app.quit();
}
const openai = new OpenAI({ apiKey: config.apiKey });

let mainWindow;
let screenshots = [];
let multiPageMode = false;
let showWindow = true;
let stage = 0; // 0 = boot up stage, 1 = multi capture, 2 = AI Answered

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

async function captureScreenshot() {
  try {
    hideInstruction();
    mainWindow.hide();
    mainWindow.setVisibleOnAllWorkspaces(false);
    mainWindow.setAlwaysOnTop(false);
    await new Promise(res => setTimeout(res, 200));

    const timestamp = Date.now();
    const imagePath = path.join(app.getPath('pictures'), `screenshot_${timestamp}.png`);
    await screenshot({ filename: imagePath });

    const imageBuffer = fsSync.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');

    mainWindow.show();
    return base64Image;
  } catch (err) {
    mainWindow.show();
    if (mainWindow.webContents) {
      mainWindow.webContents.send('error', err.message);
    }
    throw err;
  }
}

function showMainWindow() {
  mainWindow.show();
  if (stage == 2)
    mainWindow.webContents.send('show-app');
  else
    updateInstruction();
  showWindow = true;
}

function hideMainWindow() {
  mainWindow.webContents.send('hide-app');
  mainWindow.hide();
  showWindow = false;
}

async function processScreenshots() {
  try {
    // Build message with text + each screenshot
    const messages = [
      { type: "text", text: "Can you solve the question for me and give the final answer/code?" }
    ];
    for (const img of screenshots) {
      messages.push({
        type: "image_url",
        image_url: { url: `data:image/png;base64,${img}` }
      });
    }

    // Make the request
    const response = await openai.chat.completions.create({
      model: config.model,
      messages: [{ role: "user", content: messages }],
      max_tokens: 5000
    });

    // Send the text to the renderer
    mainWindow.webContents.send('analysis-result', response.choices[0].message.content);
    stage = 2;
  } catch (err) {
    console.error("Error in processScreenshots:", err);
    if (mainWindow.webContents) {
      mainWindow.webContents.send('error', err.message);
    }
  }
}

// Reset everything
function resetProcess() {
  screenshots = [];
  multiPageMode = false;
  mainWindow.webContents.send('clear-result');
  updateInstruction("Ctrl+Shift+S: Screenshot | Ctrl+Shift+A: Multi-mode | Ctrl+Shift+W: Hide Window | Ctrl+Shift+Q: Close | Ctrl+Shift+P: Panels");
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
      enableRemoteModule: true,
      transparent: true  // Ensure this is set
    },
    frame: false,
    transparent: true,  // This is crucial for transparency
    alwaysOnTop: true,
    paintWhenInitiallyHidden: true,
    contentProtection: true,
    type: 'toolbar',
    backgroundColor: '#00000000',  // Fully transparent background
    show: false,  // Don't show until ready
  });

  mainWindow.setBackgroundColor('#00000000');

  mainWindow.loadFile('index.html');
  mainWindow.setContentProtection(true);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // IPC handlers for local files
  ipcMain.handle('get-local-files', getLocalFiles);
  ipcMain.handle('read-file-content', (event, filePath) => readFileContent(filePath));

  // Ctrl+Shift+S => single or final screenshot
  globalShortcut.register('CommandOrControl+Shift+S', async () => {
    try {
      const img = await captureScreenshot();
      screenshots.push(img);
      
      if (multiPageMode) {
        updateInstruction("Multi-mode: Added screenshot. Ctrl+Shift+A to add more, Ctrl+Shift+S to finalize");
      } else {
        await processScreenshots();
      }
    } catch (error) {
      console.error("Ctrl+Shift+S error:", error);
    }
  });

  // Ctrl+Shift+A => multi-page mode
  globalShortcut.register('CommandOrControl+Shift+A', async () => {
    try {
      if (!multiPageMode) {
        multiPageMode = true;
        updateInstruction("Multi-mode: Ctrl+Shift+A to add, Ctrl+Shift+S to finalize");
      }
      const img = await captureScreenshot();
      screenshots.push(img);
      updateInstruction("Multi-mode: Added screenshot. Ctrl+Shift+A to add more, Ctrl+Shift+S to finalize");
      stage = 1;
    } catch (error) {
      console.error("Ctrl+Shift+A error:", error);
    }
  });

  // Ctrl+Shift+R => reset
  globalShortcut.register('CommandOrControl+Shift+R', () => {
    resetProcess();
  });

  // Ctrl+Shift+W => Hide app
  globalShortcut.register('CommandOrControl+Shift+W', () => {
    if (showWindow) {
      hideMainWindow();
    } else {
      showMainWindow();
    }
  });
     
  // Ctrl+Shift+Q => Quit the application
  // globalShortcut.register('CommandOrControl+Shift+I+1', () => {
  //   navigator.clipboard.writeText("Hello This is sample text p1 s s s s \nhello")
  // }p1
  
  // Ctrl+Shift+P => Toggle panels (new feature)
  globalShortcut.register('CommandOrControl+Shift+P', () => {
    mainWindow.webContents.send('toggle-panels');
  });

  // NEW SHORTCUTS: Layout management
  
  // Ctrl+Shift+1 => Full webview layout
  globalShortcut.register('CommandOrControl+Shift+1', () => {
    if (mainWindow?.webContents) {
      mainWindow.webContents.send('set-layout-full-webview');
    }
  });

  // Ctrl+Shift+2 => Search + Content layout (25% + 75%)
  globalShortcut.register('CommandOrControl+Shift+2', () => {
    if (mainWindow?.webContents) {
      mainWindow.webContents.send('set-layout-search-content');
    }
  });

  // Replace your current global shortcut handlers with these:

globalShortcut.register('Shift+Control+<', () => {
  if (mainWindow) {
    // Get current window bounds
    const bounds = mainWindow.getBounds();
    
    // Move window left by 100 pixels
    mainWindow.setBounds({
      x: bounds.x - 100,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height
    });
  }
});

globalShortcut.register('Shift+Control+>', () => {
  if (mainWindow) {
    // Get current window bounds
    const bounds = mainWindow.getBounds();
    
    // Move window right by 100 pixels
    mainWindow.setBounds({
      x: bounds.x + 100,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height
    });
  }
});

// For macOS Command key
globalShortcut.register('Shift+Command+<', () => {
  if (mainWindow) {
    const bounds = mainWindow.getBounds();
    mainWindow.setBounds({
      x: bounds.x - 100,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height
    });
  }
});

globalShortcut.register('Shift+Command+>', () => {
  if (mainWindow) {
    const bounds = mainWindow.getBounds();
    mainWindow.setBounds({
      x: bounds.x + 100,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height
    });
  }
});
}

app.whenReady().then(createWindow);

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

// Add this IPC handler in your main process
ipcMain.handle('take-screenshot', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 } // Adjust as needed
    });

    if (sources && sources.length > 0) {
      // Get the primary display
      const primarySource = sources.find(source => source.name === 'Entire screen' || source.name === 'Screen 1') || sources[0];
      
      if (primarySource && primarySource.thumbnail) {
        // Convert the thumbnail to PNG and copy to clipboard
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
