const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const http = require('http');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

let mainWindow;
let phoneShare = null;

/**
 * Create the main application window
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Snapchat Memories Viewer',
    webPreferences: {
      // Security: Enable context isolation and disable node integration
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // Required for file system access
      webSecurity: false // Allow loading local files
    },
    backgroundColor: '#000000',
    show: false // Show window only when ready
  });

  // Load the index.html file
  mainWindow.loadFile(path.join(__dirname, '../src/index.html'));

  // Show window when ready to avoid visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * Get the user data directory path for storing app data
 */
function getAppDataPath() {
  return app.getPath('userData');
}

/**
 * Recursively read all files in a directory
 */
async function readDirectoryRecursive(dirPath) {
  const fileList = [];
  
  async function readDir(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);
      
      if (entry.isDirectory()) {
        await readDir(fullPath);
      } else if (entry.isFile()) {
        // Read file content as buffer for binary files or text for JSON
        const ext = path.extname(entry.name).toLowerCase();
        
        if (ext === '.json') {
          const content = await fs.readFile(fullPath, 'utf-8');
          fileList.push({
            name: entry.name,
            path: fullPath,
            type: 'json',
            content: content
          });
        } else if (['.jpg', '.jpeg', '.png', '.gif', '.mp4', '.mov', '.webm'].includes(ext)) {
          fileList.push({
            name: entry.name,
            path: fullPath,
            fileUrl: pathToFileURL(fullPath).href,
            type: 'media',
            content: null // Media files are accessed directly by path
          });
        }
      }
    }
  }
  
  await readDir(dirPath);
  return fileList;
}

/**
 * Setup all IPC handlers - called once on app startup
 */
function setupIpcHandlers() {
  /**
   * IPC Handler: Read a file and return as base64 data URL
   */
  ipcMain.handle('read-file-as-data-url', async (event, filePath) => {
    try {
      const buffer = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      
      // Determine MIME type
      const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
        '.webm': 'video/webm'
      };
      
      const mimeType = mimeTypes[ext] || 'application/octet-stream';
      const base64 = buffer.toString('base64');
      
      return {
        success: true,
        dataUrl: `data:${mimeType};base64,${base64}`
      };
    } catch (error) {
      console.error('Error reading file:', error);
      return { success: false, error: error.message };
    }
  });

  /**
   * IPC Handler: Convert a local file path to a browser-safe file URL
   */
  ipcMain.handle('get-file-url', async (event, filePath) => {
    try {
      return {
        success: true,
        fileUrl: pathToFileURL(filePath).href
      };
    } catch (error) {
      console.error('Error creating file URL:', error);
      return { success: false, error: error.message };
    }
  });

  /**
   * IPC Handler: Select a folder using native dialog
   */
  ipcMain.handle('select-folder', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Select Memories Folder'
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const folderPath = result.filePaths[0];
      await stopPhoneSharing();
      
      // Read all files in the directory recursively
      const files = await readDirectoryRecursive(folderPath);
      
      return {
        canceled: false,
        folderPath: folderPath,
        files: files
      };
    } catch (error) {
      console.error('Error selecting folder:', error);
      return { error: error.message };
    }
  });

  /**
   * IPC Handler: Select a file using native dialog
   */
  ipcMain.handle('select-file', async (event, options = {}) => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        title: options.title || 'Select File',
        filters: options.filters || [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const filePath = result.filePaths[0];
      const content = await fs.readFile(filePath, 'utf-8');
      
      return {
        canceled: false,
        filePath: filePath,
        content: content
      };
    } catch (error) {
      console.error('Error selecting file:', error);
      return { error: error.message };
    }
  });

  /**
   * IPC Handler: Save memories data to app data directory
   */
  ipcMain.handle('save-memories-data', async (event, data, root) => {
    try {
      const appDataPath = getAppDataPath();
      const memoriesFilePath = path.join(appDataPath, 'memories-data.json');
      
      // Ensure the directory exists
      await fs.mkdir(appDataPath, { recursive: true });
      
      // Save the data
      await fs.writeFile(memoriesFilePath, JSON.stringify({ root, memories: data }, null, 2), 'utf-8');
      
      return { success: true, path: memoriesFilePath };
    } catch (error) {
      console.error('Error saving memories data:', error);
      return { success: false, error: error.message };
    }
  });

  /**
   * IPC Handler: Load memories data from app data directory
   */
  ipcMain.handle('load-memories-data', async () => {
    try {
      const appDataPath = getAppDataPath();
      const memoriesFilePath = path.join(appDataPath, 'memories-data.json');
      
      // Check if file exists
      try {
        await fs.access(memoriesFilePath);
      } catch {
        return { success: false, error: 'No saved data found' };
      }
      
      // Read and parse the data
      const content = await fs.readFile(memoriesFilePath, 'utf-8');
      const saved = JSON.parse(content);
      
      return { success: true, data: Array.isArray(saved) ? saved : saved.memories, root: Array.isArray(saved) ? null : saved.root };
    } catch (error) {
      console.error('Error loading memories data:', error);
      return { success: false, error: error.message };
    }
  });

  /**
   * IPC Handler: Clear saved memories data
   */
  ipcMain.handle('clear-memories-data', async () => {
    try {
      await stopPhoneSharing();
      const appDataPath = getAppDataPath();
      const memoriesFilePath = path.join(appDataPath, 'memories-data.json');
      
      // Check if file exists
      try {
        await fs.access(memoriesFilePath);
        await fs.unlink(memoriesFilePath);
        return { success: true };
      } catch {
        return { success: true, message: 'No data to clear' };
      }
    } catch (error) {
      console.error('Error clearing memories data:', error);
      return { success: false, error: error.message };
    }
  });

  /**
   * IPC Handler: Run a Python script with arguments
   */
  ipcMain.handle('run-python-script', async (event, scriptName, args = []) => {
    return new Promise((resolve) => {
      try {
        // Determine Python executable (try python3 first, then python)
        const pythonCommand = process.platform === 'win32' ? 'python' : 'python3';
        const scriptPath = path.join(__dirname, '../python', scriptName);
        
        // Spawn the Python process
        const pythonProcess = spawn(pythonCommand, [scriptPath, ...args]);
        
        let output = '';
        let errorOutput = '';
        
        // Capture stdout
        pythonProcess.stdout.on('data', (data) => {
          const text = data.toString();
          output += text;
          // Send real-time output to renderer
          if (mainWindow) {
            mainWindow.webContents.send('python-output', text);
          }
        });
        
        // Capture stderr
        pythonProcess.stderr.on('data', (data) => {
          const text = data.toString();
          errorOutput += text;
          // Send real-time errors to renderer
          if (mainWindow) {
            mainWindow.webContents.send('python-output', text);
          }
        });
        
        // Handle process exit
        pythonProcess.on('close', (code) => {
          if (code === 0) {
            resolve({
              success: true,
              output: output,
              exitCode: code
            });
          } else {
            resolve({
              success: false,
              error: errorOutput || 'Python script exited with error',
              exitCode: code
            });
          }
        });
        
        // Handle process errors (e.g., Python not found)
        pythonProcess.on('error', (error) => {
          resolve({
            success: false,
            error: `Failed to start Python: ${error.message}. Please ensure Python 3 is installed.`,
            exitCode: -1
          });
        });
        
      } catch (error) {
        resolve({
          success: false,
          error: error.message,
          exitCode: -1
        });
      }
    });
  });

  /**
   * IPC Handler: Check if Python is available
   */
  ipcMain.handle('check-python', async () => {
    return new Promise((resolve) => {
      const pythonCommand = process.platform === 'win32' ? 'python' : 'python3';
      const pythonProcess = spawn(pythonCommand, ['--version']);
      
      let version = '';
      
      pythonProcess.stdout.on('data', (data) => {
        version += data.toString();
      });
      
      pythonProcess.stderr.on('data', (data) => {
        version += data.toString();
      });
      
      pythonProcess.on('close', (code) => {
        if (code === 0) {
          resolve({ available: true, version: version.trim() });
        } else {
          resolve({ available: false });
        }
      });
      
      pythonProcess.on('error', () => {
        resolve({ available: false });
      });
    });
  });

  /**
   * IPC Handler: Get app path
   */
  ipcMain.handle('get-app-path', () => {
    return {
      userData: app.getPath('userData'),
      temp: app.getPath('temp'),
      documents: app.getPath('documents')
    };
  });

  ipcMain.handle('start-phone-sharing', async () => startPhoneSharing());
  ipcMain.handle('stop-phone-sharing', async () => {
    await stopPhoneSharing();
    return { success: true };
  });
}

const mediaTypes = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm'
};

function authorized(request, token) {
  const bearer = request.headers.authorization?.startsWith('Bearer ')
    ? request.headers.authorization.slice(7)
    : null;
  const queryToken = new URL(request.url, 'http://localhost').searchParams.get('token');
  const candidate = bearer || queryToken || '';
  const candidateBuffer = Buffer.from(candidate);
  const tokenBuffer = Buffer.from(token);
  return candidateBuffer.length === tokenBuffer.length && crypto.timingSafeEqual(candidateBuffer, tokenBuffer);
}

function getLocalAddress() {
  const addresses = Object.values(os.networkInterfaces()).flat().filter(item => item && !item.internal && item.family === 'IPv4');
  const preferred = addresses.find(item => /^192\.168\./.test(item.address))
    || addresses.find(item => /^10\./.test(item.address))
    || addresses.find(item => /^172\.(1[6-9]|2\d|3[01])\./.test(item.address));
  return preferred?.address || addresses[0]?.address || null;
}

async function startPhoneSharing() {
  await stopPhoneSharing();
  try {
    const storedPath = path.join(getAppDataPath(), 'memories-data.json');
    const saved = JSON.parse(await fs.readFile(storedPath, 'utf8'));
    const root = saved.root;
    const memories = Array.isArray(saved) ? saved : saved.memories;
    if (!root || !Array.isArray(memories) || memories.length === 0) {
      return { success: false, error: 'Select a Memories folder and wait for it to finish loading before starting phone sharing.' };
    }
    const rootRealPath = await fs.realpath(root);
    const records = [];
    const byId = new Map();
    for (const memory of memories) {
      if (!memory.mediaPath) continue;
      const mediaPath = path.resolve(memory.mediaPath);
      const relativePath = path.relative(path.resolve(root), mediaPath);
      if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) continue;
      const ext = path.extname(mediaPath).toLowerCase();
      if (!mediaTypes[ext]) continue;
      const id = String(records.length);
      records.push({
        id,
        filename: memory.filename || path.basename(mediaPath),
        mediaName: memory.mediaName || path.basename(mediaPath),
        date: memory.date || '',
        mediaType: memory.mediaType || 'Unknown',
        location: memory.location || '',
        locationName: memory.locationName || null
      });
      byId.set(id, mediaPath);
    }
    if (!records.length) return { success: false, error: 'No supported photo or video files were found in the selected folder.' };

    const address = getLocalAddress();
    if (!address) return { success: false, error: 'No Wi-Fi or local network connection was found. Connect this computer to the same Wi-Fi as your phone and try again.' };
    const token = crypto.randomBytes(32).toString('hex');

    const server = http.createServer(async (request, response) => {
      const requestUrl = new URL(request.url, 'http://localhost');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Referrer-Policy', 'no-referrer');
      response.setHeader('Cache-Control', 'no-store');
      if (requestUrl.pathname === '/favicon.ico') { response.writeHead(204).end(); return; }
      if (request.method === 'GET' && ['/phone.css', '/phone.js'].includes(requestUrl.pathname)) {
        const name = path.basename(requestUrl.pathname);
        const type = name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
        try {
          const file = await fs.readFile(path.join(__dirname, '../src', name));
          response.writeHead(200, { 'Content-Type': type }).end(file);
        } catch { response.writeHead(404).end('Not found.'); }
        return;
      }
      if (!authorized(request, token)) { response.writeHead(401, { 'Content-Type': 'text/plain' }).end('Sharing session expired.'); return; }
      if (request.method === 'GET' && requestUrl.pathname === '/') {
        try {
          const html = await fs.readFile(path.join(__dirname, '../src/phone.html'));
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
        } catch { response.writeHead(500).end('Phone viewer unavailable.'); }
        return;
      }
      if (request.method === 'GET' && requestUrl.pathname === '/api/memories') {
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ memories: records }));
        return;
      }
      const mediaMatch = requestUrl.pathname.match(/^\/media\/(\d+)$/);
      if (request.method === 'GET' && mediaMatch) {
        const mediaPath = byId.get(mediaMatch[1]);
        if (!mediaPath) { response.writeHead(404).end('Media not found.'); return; }
        try {
          const actualPath = await fs.realpath(mediaPath);
          const relativePath = path.relative(rootRealPath, actualPath);
          if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) { response.writeHead(403).end('Forbidden.'); return; }
          const stat = await fs.stat(actualPath);
          const mimeType = mediaTypes[path.extname(actualPath).toLowerCase()];
          const range = request.headers.range;
          if (range && mimeType.startsWith('video/')) {
            const match = range.match(/bytes=(\d*)-(\d*)/);
            if (!match) { response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end(); return; }
            const start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
            const end = match[2] && match[1] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
            if (start > end || start >= stat.size) { response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end(); return; }
            response.writeHead(206, { 'Content-Type': mimeType, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
            fsSync.createReadStream(actualPath, { start, end }).pipe(response);
          } else {
            response.writeHead(200, { 'Content-Type': mimeType, 'Content-Length': stat.size, ...(mimeType.startsWith('video/') ? { 'Accept-Ranges': 'bytes' } : {}) });
            fsSync.createReadStream(actualPath).pipe(response);
          }
        } catch { if (!response.headersSent) response.writeHead(404).end('Media file unavailable.'); }
        return;
      }
      response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found.');
    });

    const port = await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '0.0.0.0', () => resolve(server.address().port));
    });
    phoneShare = { server, token };
    const url = `http://${address}:${port}/?token=${token}`;
    const qrDataUrl = await QRCode.toDataURL(url, { margin: 2, width: 260, errorCorrectionLevel: 'M' });
    return { success: true, url, qrDataUrl, count: records.length };
  } catch (error) {
    await stopPhoneSharing();
    return { success: false, error: error.message || 'Could not start phone sharing.' };
  }
}

const fsSync = require('fs');

async function stopPhoneSharing() {
  if (!phoneShare) return;
  const active = phoneShare;
  phoneShare = null;
  await new Promise(resolve => active.server.close(() => resolve()));
}

/**
 * App lifecycle handlers
 */

// Create window when app is ready
app.whenReady().then(() => {
  setupIpcHandlers();
  createWindow();

  // On macOS, re-create window when dock icon is clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
  stopPhoneSharing();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopPhoneSharing();
});

// Security: Prevent navigation to external URLs
app.on('web-contents-created', (event, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);
    
    // Allow only file:// protocol
    if (parsedUrl.protocol !== 'file:') {
      event.preventDefault();
    }
  });
});
