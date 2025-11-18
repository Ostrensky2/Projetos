const { app, BrowserWindow } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev'); // Mantenha assim por enquanto, vamos tentar outra abordagem primeiro.

function createWindow() {
  // Cria a janela do navegador.
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      nodeIntegration: true, // Importante para algumas integrações, mas use com cuidado
      contextIsolation: false // Simplifica a comunicação se necessário
    },
    icon: path.join(__dirname, 'icon.png') // Opcional: adicione um ícone na pasta public
  });

  // Carrega o app React.
  // Em desenvolvimento, carrega do servidor local.
  // Em produção, carrega o arquivo index.html gerado no build.
  win.loadURL(
    isDev
      ? 'http://localhost:5173' // <-- Porta correta para Vite
      : `file://${path.join(__dirname, '../dist/index.html')}` // <-- Pasta correta para Vite
  );

  // Abre o DevTools (ferramentas de desenvolvedor) se estiver em modo de desenvolvimento.
  if (isDev) {
    win.webContents.openDevTools();
  }
}

// Este método será chamado quando o Electron terminar a inicialização
// e estiver pronto para criar janelas do navegador.
app.whenReady().then(createWindow);

// Finaliza o processo quando todas as janelas forem fechadas.
app.on('window-all-closed', () => {
  // No macOS, é comum os aplicativos e sua barra de menu 
  // permanecerem ativos até que o usuário saia explicitamente com Cmd + Q
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // No macOS, é comum recriar uma janela no aplicativo quando o
  // ícone da dock é clicado e não há outras janelas abertas.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});