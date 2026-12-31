using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Shlyuz
{
    internal sealed class Reply
    {
        public int port { get; set; }
        public string address { get; set; }
        public string catalog { get; set; }
        public string warning { get; set; }
        public string error { get; set; }
    }

    // One writer, one reply per line. The WebView never receives the pipe handles.
    internal sealed class LocalServer : IDisposable
    {
        private readonly Process child;
        private readonly StreamWriter input;
        private readonly SemaphoreSlim busy = new SemaphoreSlim(1);
        private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };
        private bool closing;
        public event Action Lost;

        public LocalServer()
        {
            var dir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game");
            var spec = new ProcessStartInfo(Path.Combine(dir, "node.exe"), "host.cjs")
            {
                WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
            };
            spec.EnvironmentVariables.Remove("NODE_OPTIONS");
            spec.EnvironmentVariables.Remove("NODE_PATH");
            child = new Process { StartInfo = spec, EnableRaisingEvents = true };
            child.Exited += (s,e) => { if (!closing) Lost?.Invoke(); };
            child.Start();
            child.BeginErrorReadLine();
            input = new StreamWriter(child.StandardInput.BaseStream, new UTF8Encoding(false)) { AutoFlush = true };
        }

        public async Task<Reply> Ask(string op, string filename = null)
        {
            await busy.WaitAsync();
            try
            {
                if (closing || child.HasExited) throw new IOException("Сервер остановлен.");
                await input.WriteLineAsync(json.Serialize(new { op, filename }));
                var line = await child.StandardOutput.ReadLineAsync();
                if (line == null) throw new IOException("Сервер не ответил.");
                var result = json.Deserialize<Reply>(line);
                if (result.error != null) throw new IOException(result.error);
                return result;
            }
            finally { busy.Release(); }
        }

        public void Dispose()
        {
            if (closing) return;
            closing = true;
            try { input.Dispose(); } catch (IOException) { }
            try
            {
                if (!child.WaitForExit(4200)) { child.Kill(); child.WaitForExit(2000); }
            }
            catch (InvalidOperationException) { }
            finally { child.Dispose(); }
        }
    }
}
