// The native window owns this child through anonymous pipes. No file or
// management command is registered on the HTTP listener used by players.
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {createInterface} = require('node:readline');
const {startWithAvailablePort} = require('./launch-port.cjs');

const LIMIT = 16 * 1024 * 1024;
function activeFile(roaming) {
  // Keep the existing per-user location across both previous package names.
  const paths = ['Шлюз', 'shlyuz-desktop'].map(dir => path.join(roaming, dir, 'catalog-active.json'));
  return paths.find(name => fs.existsSync(name)) || paths[0];
}
function readJson(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > LIMIT)
    throw Error('Выберите обычный файл JSON размером до 16 МБ.');
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function save(file, value) {
  const data = JSON.stringify(value) + '\n';
  if (Buffer.byteLength(data) > LIMIT) throw Error('Каталог после обработки превышает 16 МБ.');
  const tmp = path.join(path.dirname(file), '.shlyuz-' + randomUUID() + '.tmp');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  try {
    fs.writeFileSync(tmp, data, {flag:'wx', mode:0o600});
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, {force:true}); }
}
function createBridge(api, home, roaming) {
  const file = activeFile(roaming);
  const dir = path.join(home, 'voicebank');
  const current = () => fs.existsSync(file) ? api.validateActiveStudioRecord(readJson(file)).pack : null;
  let candidate, server, voiceBank, warning;
  async function stop() {
    if (server) { await server.close(); server = null; }
  }
  async function start() {
    await stop();
    server = await startWithAvailablePort(api.startServer, {
      root:path.join(home,'web'), voiceBank, studioCatalogPath:file
    });
    return {port:server.port, warning};
  }
  async function command({op, filename}) {
    switch (op) {
      case 'start':
        if (fs.existsSync(path.join(dir, 'runtime-profile.json'))) {
          try { voiceBank = api.loadVerifiedDutyBank(dir); }
          catch { warning = 'Записи Дежурного повреждены. До переустановки будут доступны текстовые реплики.'; }
        }
        return start();
      case 'address': {
        const response = await fetch('http://127.0.0.1:' + server.port + '/api', {headers:{'X-Screen':'tv'}});
        if (!response.ok) throw Error('Игра пока не отвечает.');
        const tv = await response.json();
        return {address:tv.urls?.find(url=>!url.startsWith('http://127.')) || ''};
      }
      case 'load': return {catalog:JSON.stringify(current())};
      case 'review': {
        candidate = null;
        const pack = readJson(filename);
        if (pack.format !== 'shlyuz-studio-pack') throw Error('Нужен JSON, экспортированный мастерской контента.');
        candidate = api.createActiveStudioRecord(pack, {approveFamily:true});
        return {};
      }
      case 'discard': candidate = null; return {};
      case 'apply':
        if (!candidate) throw Error('Сначала проверьте каталог.');
        save(file, candidate);
        candidate = null;
        return start();
      case 'export': {
        const pack = current();
        if (!pack) throw Error('Для экспорта базового каталога откройте мастерскую и нажмите «Экспорт».');
        if (path.resolve(filename).toLowerCase() === path.resolve(file).toLowerCase())
          throw Error('Сохраните копию отдельно от рабочего каталога.');
        save(filename, pack);
        return {};
      }
      case 'reset':
        fs.rmSync(file, {force:true});
        candidate = null;
        return start();
      default: throw Error('Неизвестная команда окна игры.');
    }
  }
  return {command, stop};
}
async function run() {
  console.log = console.error;
  const bridge = createBridge(require('./server.cjs'), __dirname, process.env.APPDATA);
  const input = createInterface({input:process.stdin, crlfDelay:Infinity});
  // EOF also occurs if the window crashes or is killed by Windows.
  process.stdin.once('end', () => setTimeout(() => process.exit(0), 3500).unref());
  for await (const line of input) {
    let output;
    try { output = await bridge.command(JSON.parse(line)); }
    catch (e) { output = {error:e.message}; }
    process.stdout.write(JSON.stringify(output) + '\n');
  }
  await bridge.stop();
}
if (require.main === module) run().catch(e=>{ console.error(e); process.exitCode = 1; });
module.exports = {createBridge, activeFile};
