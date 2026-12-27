using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using Financeiro.Api;
using Financeiro.Application;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace Financeiro.Tray;

internal static class Program
{
    private const string MutexName = @"Local\FinanceiroPessoalLocalTray";

    [STAThread]
    private static void Main(string[] args)
    {
        var startInBackground = args.Any(arg => string.Equals(arg, "--background", StringComparison.OrdinalIgnoreCase));
        var appEnvPreview = AppEnv.Load(args);
        var localUrl = $"http://localhost:{appEnvPreview.Port}";

        using var mutex = new Mutex(initiallyOwned: true, MutexName, out var createdNew);
        if (!createdNew)
        {
            if (!startInBackground) OpenBrowser(localUrl);
            return;
        }

        ApplicationConfiguration.Initialize();

        WebApplication? webApp = null;
        AppEnv? resolvedEnv = null;
        try
        {
            (webApp, resolvedEnv) = FinanceiroHostFactory.Build(args, AppContext.BaseDirectory);
            webApp.StartAsync().GetAwaiter().GetResult();
            localUrl = $"http://localhost:{resolvedEnv.Port}";
        }
        catch (Exception exception)
        {
            MessageBox.Show(
                $"Não foi possível iniciar o Financeiro:\n\n{exception.Message}",
                "Financeiro",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return;
        }

        if (!startInBackground)
            OpenBrowser(localUrl);

        using var appIcon = CreateBrandIcon();
        using var trayContext = new FinanceiroTrayContext(webApp, resolvedEnv!, localUrl, appIcon, startInBackground);
        System.Windows.Forms.Application.Run(trayContext);
    }

    private static void OpenBrowser(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
            // Ignora falha ao abrir o navegador padrão; usuário ainda pode clicar no ícone da bandeja.
        }
    }

    private static Icon CreateBrandIcon()
    {
        using var bitmap = new Bitmap(32, 32);
        using (var graphics = Graphics.FromImage(bitmap))
        {
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            graphics.Clear(Color.Transparent);

            using var bgBrush = new SolidBrush(Color.FromArgb(21, 128, 61));
            using var path = new GraphicsPath();
            const int radius = 8;
            path.AddArc(0, 0, radius * 2, radius * 2, 180, 90);
            path.AddArc(32 - radius * 2, 0, radius * 2, radius * 2, 270, 90);
            path.AddArc(32 - radius * 2, 32 - radius * 2, radius * 2, radius * 2, 0, 90);
            path.AddArc(0, 32 - radius * 2, radius * 2, radius * 2, 90, 90);
            path.CloseFigure();
            graphics.FillPath(bgBrush, path);

            using var font = new Font("Segoe UI", 16, FontStyle.Bold, GraphicsUnit.Pixel);
            using var textBrush = new SolidBrush(Color.White);
            using var format = new StringFormat
            {
                Alignment = StringAlignment.Center,
                LineAlignment = StringAlignment.Center
            };
            graphics.DrawString("F", font, textBrush, new RectangleF(0, 1, 32, 31), format);
        }

        return Icon.FromHandle(bitmap.GetHicon());
    }

    private sealed class FinanceiroTrayContext : ApplicationContext
    {
        private readonly WebApplication _webApp;
        private readonly AppEnv _appEnv;
        private readonly string _url;
        private readonly NotifyIcon _notifyIcon;
        private readonly ToolStripMenuItem _startupItem;
        private bool _exiting;

        public FinanceiroTrayContext(
            WebApplication webApp,
            AppEnv appEnv,
            string url,
            Icon icon,
            bool startInBackground)
        {
            _webApp = webApp;
            _appEnv = appEnv;
            _url = url;

            var menu = new ContextMenuStrip();

            var openItem = new ToolStripMenuItem("Abrir Financeiro")
            {
                Font = new Font(menu.Font, FontStyle.Bold)
            };
            openItem.Click += (_, _) => OpenBrowser(_url);

            var backupItem = new ToolStripMenuItem("Fazer backup agora");
            backupItem.Click += async (_, _) => await RunBackupAsync();

            var openDataItem = new ToolStripMenuItem("Abrir pasta de dados");
            openDataItem.Click += (_, _) => OpenDataFolder();

            _startupItem = new ToolStripMenuItem("Iniciar com o Windows")
            {
                Checked = SafeIsStartupEnabled(),
                CheckOnClick = true
            };
            _startupItem.CheckedChanged += (_, _) => ToggleStartup();

            var exitItem = new ToolStripMenuItem("Sair");
            exitItem.Click += async (_, _) => await ShutdownAsync();

            menu.Items.Add(openItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(backupItem);
            menu.Items.Add(openDataItem);
            menu.Items.Add(_startupItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(exitItem);

            _notifyIcon = new NotifyIcon
            {
                Icon = icon,
                Text = $"Financeiro ({_url})",
                ContextMenuStrip = menu,
                Visible = true
            };
            _notifyIcon.DoubleClick += (_, _) => OpenBrowser(_url);

            if (!startInBackground)
            {
                _notifyIcon.ShowBalloonTip(
                    3500,
                    "Financeiro em execução",
                    "O app continua rodando perto do relógio mesmo se você fechar o navegador.",
                    ToolTipIcon.Info);
            }
        }

        private async Task RunBackupAsync()
        {
            try
            {
                using var scope = _webApp.Services.CreateScope();
                var service = scope.ServiceProvider.GetRequiredService<ImportExportService>();
                var backup = await service.CreateBackupAsync("manual");
                _notifyIcon.ShowBalloonTip(
                    3000,
                    "Backup concluído",
                    $"Salvo em data/backups/{backup.Filename}",
                    ToolTipIcon.Info);
            }
            catch (Exception exception)
            {
                _notifyIcon.ShowBalloonTip(
                    4000,
                    "Erro no backup",
                    exception.Message,
                    ToolTipIcon.Error);
            }
        }

        private void OpenDataFolder()
        {
            var dataDir = Path.GetDirectoryName(_appEnv.DatabasePath);
            if (!string.IsNullOrWhiteSpace(dataDir))
            {
                Directory.CreateDirectory(dataDir);
                OpenBrowser(dataDir);
            }
        }

        private static bool SafeIsStartupEnabled()
        {
            try { return StartupRegistration.IsEnabled(); }
            catch { return false; }
        }

        private void ToggleStartup()
        {
            try
            {
                StartupRegistration.SetEnabled(_startupItem.Checked);
            }
            catch (Exception exception)
            {
                _startupItem.Checked = SafeIsStartupEnabled();
                _notifyIcon.ShowBalloonTip(
                    4000,
                    "Não foi possível alterar inicialização",
                    exception.Message,
                    ToolTipIcon.Warning);
            }
        }

        private async Task ShutdownAsync()
        {
            if (_exiting) return;
            _exiting = true;
            _notifyIcon.Visible = false;

            try
            {
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(10));
                await _webApp.StopAsync(cts.Token);
                await _webApp.DisposeAsync();
            }
            catch
            {
                // Ignora erros no encerramento após tentativa de graceful shutdown.
            }
            finally
            {
                _notifyIcon.Dispose();
                ExitThread();
            }
        }
    }
}
