import re
import sys

with open('index.html', 'r', encoding='utf-8') as f:
    html_content = f.read()

# 1. Update panels-container CSS and add new CSS for the toolbar, chat, and glassmorphism.
css_additions = """
    /* Glassmorphism & Toolbar */
    .top-toolbar {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 40px;
      background: rgba(20, 20, 20, 0.4);
      backdrop-filter: blur(15px);
      -webkit-backdrop-filter: blur(15px);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 15px;
      color: #fff;
      font-size: 12px;
      z-index: 10000;
      -webkit-app-region: drag;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .top-toolbar span {
      background: rgba(255, 255, 255, 0.1);
      padding: 4px 8px;
      border-radius: 4px;
      -webkit-app-region: no-drag;
    }

    #panels-container {
      position: fixed;
      top: 40px; /* adjusted for toolbar */
      left: 0;
      width: 100%;
      height: calc(100% - 40px);
      display: none;
      z-index: 9997;
    }
    
    .glass-panel {
      background: rgba(30, 30, 30, 0.6) !important;
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border-right: 1px solid rgba(255,255,255,0.1);
    }
    
    /* Conversation Panel Styles */
    .chat-panel {
      display: flex;
      flex-direction: column;
    }
    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 15px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .chat-bubble {
      max-width: 80%;
      padding: 10px 15px;
      border-radius: 12px;
      font-size: 14px;
      line-height: 1.4;
      word-wrap: break-word;
      color: #fff;
    }
    .chat-bubble.user {
      align-self: flex-end;
      background: #2b5278;
      border-bottom-right-radius: 2px;
    }
    .chat-bubble.ai {
      align-self: flex-start;
      background: rgba(255,255,255,0.1);
      border-bottom-left-radius: 2px;
    }
    .chat-input-area {
      display: flex;
      padding: 10px;
      background: rgba(0,0,0,0.3);
      border-top: 1px solid rgba(255,255,255,0.1);
    }
    .chat-input-area input {
      flex: 1;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 6px;
      color: #fff;
      padding: 8px 12px;
      outline: none;
      -webkit-appearance: auto;
      cursor: text !important;
    }
    .chat-input-area input:focus {
      border-color: rgba(100,149,237,0.5);
    }
    .chat-input-area button {
      background: #6366f1;
      color: #fff;
      border: none;
      padding: 8px 15px;
      margin-left: 10px;
      border-radius: 6px;
      cursor: pointer !important;
      font-weight: bold;
    }
    
    #static-html-container {
      width: 100%;
      height: calc(100% - 41px);
      display: flex;
      flex-direction: column;
    }
    #static-html-container iframe {
      flex: 1;
      width: 100%;
      border: none;
      background: #fff;
    }
"""

# Inject CSS just before </style>
html_content = html_content.replace('</style>', css_additions + '\n  </style>')

# Replace #instruction-banner with .top-toolbar in the body
body_replacement = """
  <div class="top-toolbar">
    <span>Cmd+Shift+S: Screenshot</span>
    <span>Cmd+Shift+A: Voice</span>
    <span>Cmd+Shift+W: Hide</span>
    <span>Ctrl+Shift+P: Panels</span>
  </div>
"""
html_content = re.sub(r'<div id="instruction-banner"></div>', body_replacement, html_content)

# Replace the panels container
old_panels = re.search(r'<div id="panels-container">.*?(?=<script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js">)', html_content, re.DOTALL)
if old_panels:
    new_panels = """
  <div id="panels-container" class="visible">
    <!-- Panel 1: AI Webview -->
    <div id="webview-panel" class="panel glass-panel">
      <div class="panel-header">
        <button class="webview-btn" onclick="copyP1Prompt()" style="float: right; margin-left: 5px;">P1</button>
        <button class="webview-btn" onclick="copyP2Prompt()" style="float: right; margin-left: 5px;">P2</button>
        <button class="webview-btn" onclick="refreshWebview()" style="float: right; margin-left: 5px;">Refresh</button>
        <button class="webview-btn" onclick="backWebview()" style="float: right; margin-left: 5px;">Back</button>
      </div>
      <div id="webview-controls">
        <button class="webview-btn" onclick="loadWebview('https://chat.openai.com')">OpenAI</button>
        <button class="webview-btn" onclick="loadWebview('https://chat.deepseek.com')">DeepSeek</button>
        <button class="webview-btn" onclick="loadWebview('https://gemini.google.com')">Google AI</button>
        <button class="webview-btn" onclick="loadWebview('https://claude.ai')">Claude</button>
        <button class="webview-btn" onclick="loadWebview('https://perplexity.ai/')">Perplexity</button>
      </div>
      <div class="panel-content">
        <webview id="webview-container" src="about:blank" style="width: 100%; height: 100%"></webview>
      </div>
    </div>
    
    <!-- Panel 2: Static HTML File Viewer -->
    <div id="files-panel" class="panel glass-panel">
      <div class="panel-header">Static HTML Files</div>
      <input type="text" id="files-search" placeholder="Search local HTML files...">
      <div id="files-list" style="height: 30%; border-bottom: 1px solid rgba(255,255,255,0.1);"></div>
      <div id="static-html-container">
        <iframe id="static-html-frame" src="about:blank"></iframe>
      </div>
    </div>
    
    <!-- Panel 3: Conversation (Parakeet style) -->
    <div id="content-panel" class="panel glass-panel chat-panel">
      <div class="panel-header">Chat (Local Memory)</div>
      <div id="chat-messages" class="chat-messages">
        <!-- Chat bubbles appended here via JS -->
      </div>
      <div class="chat-input-area">
        <input type="text" id="chat-input" placeholder="Type a message to AI..." />
        <button id="chat-send-btn">Send</button>
      </div>
    </div>
  </div>
  """
    html_content = html_content[:old_panels.start()] + new_panels + html_content[old_panels.end():]

# Add Javascript for Chat Panel and new Toolbar behavior
js_additions = """
    // --- Chat Panel Logic ---
    let chatHistory = [];
    
    async function initChat() {
      chatHistory = await ipcRenderer.invoke('load-chat-history');
      renderChat();
    }
    
    function renderChat() {
      const messagesContainer = document.getElementById('chat-messages');
      messagesContainer.innerHTML = '';
      chatHistory.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.className = `chat-bubble ${msg.role}`;
        if (msg.role === 'ai') {
          bubble.innerHTML = marked.parse(msg.content);
        } else {
          bubble.textContent = msg.content;
        }
        messagesContainer.appendChild(bubble);
      });
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    async function handleChatSend() {
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (!text) return;
      
      // Add user message
      chatHistory.push({ role: 'user', content: text });
      input.value = '';
      renderChat();
      
      // Format messages for Ollama API
      const messages = chatHistory.map(m => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.content
      }));
      
      try {
        const btn = document.getElementById('chat-send-btn');
        btn.disabled = true;
        btn.textContent = '...';
        
        const response = await ipcRenderer.invoke('send-chat-to-ollama', messages);
        
        // Add AI response
        chatHistory.push({ role: 'ai', content: response });
        await ipcRenderer.invoke('save-chat-history', chatHistory);
        renderChat();
      } catch (err) {
        console.error('Chat error:', err);
        chatHistory.push({ role: 'ai', content: 'Error: ' + err.message });
        renderChat();
      } finally {
        const btn = document.getElementById('chat-send-btn');
        btn.disabled = false;
        btn.textContent = 'Send';
      }
    }
    
    document.getElementById('chat-send-btn').addEventListener('click', handleChatSend);
    document.getElementById('chat-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleChatSend();
    });
    
    // Initialize chat on load
    window.addEventListener('DOMContentLoaded', initChat);
    
    // --- Static HTML Viewer Override ---
    // Override loadFileContent to load html directly in iframe
    const originalLoadFileContent = loadFileContent;
    loadFileContent = async (filePath) => {
      if (filePath.match(/\\.(html|htm)$/i)) {
        const frame = document.getElementById('static-html-frame');
        frame.src = "file://" + filePath;
      } else {
        // use fallback if not html
        originalLoadFileContent(filePath);
      }
    };
    
    // Remove the instruction banner updates as we use top-toolbar now
    updateBanner = (text, show = true) => {
      // Do nothing, we removed the banner
    };
"""

# Insert JS additions before the last </script>
script_end = html_content.rfind('</script>')
if script_end != -1:
    html_content = html_content[:script_end] + js_additions + '\n  ' + html_content[script_end:]

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html_content)

print("Updated index.html successfully.")
