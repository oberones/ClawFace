const { ipcMain, shell } = require("electron");

function registerDesktopIpcHandlers(params) {
  const {
    readImageFile,
    fetchImageUrl,
    showImageContextMenu,
    setGatewayUrl,
    setFsServerUrl,
    projectWorkbench,
  } = params || {};

  if (
    typeof readImageFile !== "function" ||
    typeof fetchImageUrl !== "function" ||
    typeof showImageContextMenu !== "function" ||
    typeof setGatewayUrl !== "function" ||
    typeof setFsServerUrl !== "function"
  ) {
    throw new Error("registerDesktopIpcHandlers requires all handler callbacks");
  }

  ipcMain.handle("desktop:beep", () => {
    try {
      shell.beep();
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle("desktop:read-image-file", (_event, rawPath) => {
    return readImageFile(rawPath);
  });

  ipcMain.handle("desktop:fetch-image-url", (_event, rawUrl) => {
    return fetchImageUrl(rawUrl);
  });

  ipcMain.handle("desktop:show-image-context-menu", (event, payload) => {
    return showImageContextMenu(event, payload);
  });

  ipcMain.handle("desktop:set-gateway-url", (_event, rawGatewayUrl) => {
    return setGatewayUrl(rawGatewayUrl);
  });

  ipcMain.handle("desktop:set-fs-server-url", (_event, rawUrl) => {
    return setFsServerUrl(rawUrl);
  });

  if (
    projectWorkbench &&
    typeof projectWorkbench.selectProjectFolder === "function" &&
    typeof projectWorkbench.inspectProjectFolder === "function" &&
    typeof projectWorkbench.initSpeckitProject === "function"
  ) {
    ipcMain.handle("desktop:project-workbench:select-folder", (event) => {
      return projectWorkbench.selectProjectFolder(event);
    });

    ipcMain.handle("desktop:project-workbench:inspect-folder", (event, payload) => {
      return projectWorkbench.inspectProjectFolder(event, payload);
    });

    ipcMain.handle("desktop:project-workbench:init-speckit", (event, payload) => {
      return projectWorkbench.initSpeckitProject(event, payload);
    });
  }
}

module.exports = {
  registerDesktopIpcHandlers,
};
