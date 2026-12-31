using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Shlyuz
{
    internal sealed class GameWindow : Form
    {
        private const string Title = "Шлюз";
        private readonly MenuStrip menu = new MenuStrip();
        private readonly WebView2 tv = new WebView2 { Dock = DockStyle.Fill };
        private CoreWebView2Environment engine;
        private LocalServer server;
        private Form studio;
        private string tvUrl;
        private bool fullscreen, leaving;
        private FormWindowState previousState;
        private Rectangle previousBounds;

        [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
        [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr window, int command);

        [STAThread]
        private static void Main()
        {
            bool first;
            using (var once = new Mutex(true, @"Local\Shlyuz.Game.Window", out first))
            {
                if (!first)
                {
                    var current = Process.GetCurrentProcess();
                    foreach (var other in Process.GetProcessesByName(current.ProcessName))
                    {
                        if (other.Id == current.Id || current.SessionId != other.SessionId || other.MainWindowHandle == IntPtr.Zero) continue;
                        ShowWindowAsync(other.MainWindowHandle, 9);
                        SetForegroundWindow(other.MainWindowHandle);
                        break;
                    }
                    return;
                }
                SetProcessDPIAware();
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (var game = new GameWindow()) Application.Run(game);
            }
        }

        private GameWindow()
        {
            Text = Title + " · Запуск…";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor = Color.FromArgb(7, 27, 37);
            tv.DefaultBackgroundColor = BackColor;
            MinimumSize = new Size(800, 600);
            StartPosition = FormStartPosition.CenterScreen;
            Size = new Size(1440, 900);
            WindowState = FormWindowState.Maximized;
            Controls.Add(tv);
            Controls.Add(menu);
            menu.Enabled = false;
            menu.RenderMode = ToolStripRenderMode.System;
            MainMenuStrip = menu;
            var game = new ToolStripMenuItem("&Игра");
            game.DropDownItems.Add(Button("Подключение телефонов", Connections));
            game.DropDownItems.Add(new ToolStripSeparator());
            game.DropDownItems.Add(Button("Мастерская контента", OpenStudio));
            game.DropDownItems.Add(Button("Импортировать и применить каталог…", Import));
            game.DropDownItems.Add(Button("Экспорт активного каталога…", Export));
            game.DropDownItems.Add(Button("Вернуть базовый каталог…", ResetCatalog));
            game.DropDownItems.Add(new ToolStripSeparator());
            game.DropDownItems.Add("Выход", null, (s,e) => Close());
            var view = new ToolStripMenuItem("&Вид");
            var toggle = new ToolStripMenuItem("Полноэкранный режим", null, (s,e) => ToggleFullScreen());
            toggle.ShortcutKeyDisplayString = "F11";
            view.DropDownItems.Add(toggle);
            var motion = new ToolStripMenuItem("Анимации ТВ");
            motion.DropDownItems.Add(Button("Автоматически", () => Motion("auto")));
            motion.DropDownItems.Add(Button("Облегчённые", () => Motion("light")));
            motion.DropDownItems.Add(Button("Полные", () => Motion("full")));
            view.DropDownItems.Add(motion);
            menu.Items.Add(game);
            menu.Items.Add(view);
            Shown += async (s,e) =>
            {
                try
                {
                    server = new LocalServer();
                    server.Lost += () =>
                    {
                        if (!leaving && IsHandleCreated)
                            BeginInvoke((Action)(() => Fail("Связь с локальным сервером потеряна. Перезапустите игру.")));
                    };
                    var start = server.Ask("start");
                    var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Shlyuz", "WebView2");
                    engine = await CoreWebView2Environment.CreateAsync(null, data,
                        new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
                    await Prepare(tv, url => url == tvUrl);
                    tv.KeyDown += (sender,key) =>
                    {
                        if (key.KeyCode == Keys.F11 || (fullscreen && key.KeyCode == Keys.Escape))
                        { key.Handled = true; ToggleFullScreen(); }
                    };
                    tv.NavigationCompleted += async (sender,ev) =>
                    {
                        if (leaving || tv.Source?.AbsoluteUri != tvUrl) return;
                        try
                        {
                            if (!ev.IsSuccess) throw new IOException("Не удалось открыть локальную игру. " + ev.WebErrorStatus);
                            // The installed-app check waits for the real lobby, not a blank native window.
                            for (int i = 0; i < 160 && !leaving; i++)
                            {
                                if (await tv.ExecuteScriptAsync("!!(typeof v !== 'undefined' && v?.tv && document.querySelector('.approved-stage'))") == "true")
                                {
                                    Text = Title;
                                    menu.Enabled = true;
                                    tv.Focus();
                                    return;
                                }
                                await Task.Delay(250);
                            }
                            if (!leaving) Fail("Не удалось загрузить игровой экран.");
                        }
                        catch (Exception ex) { Fail(ex.Message); }
                    };
                    ShowGame(await start);
                }
                catch (WebView2RuntimeNotFoundException) { Fail("Компонент Microsoft Edge WebView2 недоступен. Повторите установку игры."); }
                catch (Exception ex) { Fail(ex.Message); }
            };
        }

        private void Fail(string reason)
        {
            if (leaving || IsDisposed) return;
            leaving = true;
            MessageBox.Show(this, reason, "Шлюз · Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }

        private async Task Prepare(WebView2 page, Func<string,bool> allow)
        {
            await page.EnsureCoreWebView2Async(engine);
            var core = page.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.NavigationStarting += (s,e) => e.Cancel = !allow(e.Uri);
            core.NewWindowRequested += (s,e) => e.Handled = true;
            core.PermissionRequested += (s,e) => e.State = CoreWebView2PermissionState.Deny;
        }

        private void ShowGame(Reply info)
        {
            if (leaving) return;
            if (info.port < 1 || info.port > 65535) throw new IOException("Не удалось создать комнату.");
            if (!string.IsNullOrEmpty(info.warning)) MessageBox.Show(this, info.warning, Title);
            menu.Enabled = false;
            Text = Title + " · Запуск…";
            var target = "http://127.0.0.1:" + info.port + "/tv";
            if (target == tvUrl) tv.Reload();
            else { tvUrl = target; tv.Source = new Uri(tvUrl); }
        }

        private ToolStripMenuItem Button(string label, Func<Task> command)
        {
            return new ToolStripMenuItem(label, null, async (s,e) =>
            {
                try { await command(); }
                catch (Exception ex) { if (!leaving) MessageBox.Show(this, ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error); }
            });
        }

        private Task Motion(string mode) => tv.ExecuteScriptAsync("window.ShlyuzMotion?.select('" + mode + "')");

        protected override bool ProcessCmdKey(ref Message msg, Keys key)
        {
            if (key == Keys.F11 || (fullscreen && key == Keys.Escape)) { ToggleFullScreen(); return true; }
            return base.ProcessCmdKey(ref msg, key);
        }

        private void ToggleFullScreen()
        {
            if (!fullscreen)
            {
                var screen = Screen.FromControl(this);
                previousState = WindowState;
                previousBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                WindowState = FormWindowState.Normal;
                menu.Visible = false;
                FormBorderStyle = FormBorderStyle.None;
                Bounds = screen.Bounds;
            }
            else
            {
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = previousBounds;
                WindowState = previousState;
                menu.Visible = true;
            }
            fullscreen = !fullscreen;
        }

        private async Task Connections()
        {
            string url = (await server.Ask("address")).address;
            MessageBox.Show(this, (string.IsNullOrEmpty(url) ? "Подключите компьютер к Wi-Fi или Ethernet." :
                "Отсканируйте QR-код на телевизоре или откройте на телефоне\n" + url) +
                "\n\nКомпьютер и телефоны должны быть в одной домашней сети. Проверьте, что гостевая изоляция выключена и игра разрешена в частной сети.",
                "Подключение телефонов");
        }

        private async Task OpenStudio()
        {
            if (studio != null && !studio.IsDisposed) { studio.Activate(); return; }
            var editor = new WebView2 { Dock = DockStyle.Fill };
            var window = new Form { Text = "Шлюз · Мастерская контента", Icon = Icon,
                Size = new Size(1360,880), MinimumSize = new Size(650,520), StartPosition = FormStartPosition.CenterParent };
            studio = window;
            window.Controls.Add(editor);
            window.Show(this);
            try
            {
                var file = new Uri(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game", "studio", "editor.html"));
                await Prepare(editor, url => new Uri(url).Equals(file));
                var pack = (await server.Ask("load")).catalog;
                editor.NavigationCompleted += async (s,e) =>
                {
                    if (e.IsSuccess && pack != "null" && !window.IsDisposed)
                        await editor.ExecuteScriptAsync("window.ShlyuzStudio?.loadFromDesktop(" + pack + ")");
                };
                editor.Source = file;
            }
            catch { window.Close(); throw; }
        }

        private bool Confirm(string message)
        {
            return MessageBox.Show(this, message + "\n\nТекущая партия и комната будут закрыты.",
                "Применить каталог", MessageBoxButtons.OKCancel, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.OK;
        }

        private async Task Import()
        {
            using (var picker = new OpenFileDialog { Filter = "Каталог JSON|*.json", Title = "Импорт каталога" })
            {
                if (picker.ShowDialog(this) != DialogResult.OK) return;
                await server.Ask("review", picker.FileName);
            }
            if (!Confirm("Проверили содержание каталога, включая семейный режим?"))
            { await server.Ask("discard"); return; }
            ShowGame(await server.Ask("apply"));
        }

        private async Task Export()
        {
            using (var picker = new SaveFileDialog { Filter = "Каталог JSON|*.json", FileName = "shlyuz-studio-pack.json" })
                if (picker.ShowDialog(this) == DialogResult.OK) await server.Ask("export", picker.FileName);
        }

        private async Task ResetCatalog()
        {
            if (Confirm("Вернуть базовый каталог игры? Сохраните нужные изменения перед сбросом."))
                ShowGame(await server.Ask("reset"));
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            leaving = true;
            tv.Dispose();
            server?.Dispose();
            base.OnFormClosed(e);
        }
    }
}
