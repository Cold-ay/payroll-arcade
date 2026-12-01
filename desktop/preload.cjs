const { contextBridge, ipcRenderer: ipc } = require("electron");
const listen = (name, callback) => ipc.on(name, (_event, value) => callback(value));
contextBridge.exposeInMainWorld("deskCat", {
  initial: () => ipc.invoke("pet-initial"),
  onState: (cb) => listen("pet-state", cb),
  onCursor: (cb) => listen("pet-cursor", cb),
  onPat: (cb) => listen("pet-pat", cb),
  onStretch: (cb) => listen("pet-stretch", cb),
  onLift: (cb) => listen("pet-lift", cb),
  onView: (cb) => listen("pet-view", cb),
  reveal: () => ipc.send("pet-reveal"),
  hit: (x, y, over) => ipc.send("pet-hit", { x, y, over: over === true }),
  down: (part) => ipc.send("pet-down", part === "badge" ? "badge" : "cat"),
  up: () => ipc.send("pet-up"),
  cancel: () => ipc.send("pet-cancel"),
  menu: () => ipc.send("pet-menu"),
});
