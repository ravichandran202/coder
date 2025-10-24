const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Main to Renderer
  on: (channel, callback) => {
    ipcRenderer.on(channel, (event, ...args) => callback(...args));
  },
  // Renderer to Main
  send: (channel, ...args) => {
    ipcRenderer.send(channel, ...args);
  },
  // Renderer to Main and back
  invoke: (channel, ...args) => {
    return ipcRenderer.invoke(channel, ...args);
  }
});