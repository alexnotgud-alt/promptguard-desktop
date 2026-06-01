// preload.js — context-isolated bridge between renderer and main process
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pg", {
  getConstraints:  ()           => ipcRenderer.invoke("get-constraints"),
  saveConstraints: (constraints) => ipcRenderer.send("save-constraints", constraints),
  injectAndSend:   ()           => ipcRenderer.send("inject-and-send"),
  closeWindow:     ()           => ipcRenderer.send("close-window"),
  dragWindow:      (dx, dy)     => ipcRenderer.send("drag-window", { dx, dy }),
});
