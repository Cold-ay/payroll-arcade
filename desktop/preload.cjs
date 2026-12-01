const { contextBridge, ipcRenderer: ipc } = require("electron");
const listen = (name, callback) => ipc.on(name, (_event, value) => callback(value));
contextBridge.exposeInMainWorld("deskCat", {
  initial: () => ipc.invoke("pet-initial"),
  onState: (cb) => listen("pet-state", cb),
  onCursor: (cb) => listen("pet-cursor", cb),
  onPat: (cb) => listen("pet-pat", cb),
  hit: (value) => ipc.send("pet-hit", value === true),
  down: (part) => ipc.send("pet-down", part === "badge" ? "badge" : "cat"),
  up: () => ipc.send("pet-up"),
  cancel: () => ipc.send("pet-cancel"),
  menu: () => ipc.send("pet-menu"),
});
