const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("catSettings", {
  read: () => ipcRenderer.invoke("settings-read"),
  change: (key, value) => ipcRenderer.invoke("settings-change", key, value),
  onState: (callback) => ipcRenderer.on("settings-state", (_event, state) => callback(state)),
});
