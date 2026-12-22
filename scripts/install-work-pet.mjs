/** Local desktop upgrade. Invoke after quitting DSH. Never closes the user's app. */
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const root = resolve(import.meta.dirname, '..')
const name = 'dsh-pets-multiworkers'
const readJson = file => JSON.parse(readFileSync(file,'utf8'))
const version = readJson(join(root,'package.json')).version
const previous = '1.8.1'
const profile = join(process.env.DSH_HOME || join(homedir(),'.dsh'), 'profiles/desktop')
const pkg = join(profile,'node_modules',name)
const archive = join(root,'output',name+'-'+version+'.tgz')
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const home = process.env.LOCALAPPDATA
const apps = [home, home?.replace(/^[A-Za-z]:/, 'D:'),process.env.ProgramFiles]
  .filter(Boolean).flatMap(dir=>[join(dir,'Programs/DeepSeek Harness'),join(dir,'DeepSeek Harness')])
const app = apps.find(p=>existsSync(join(p,'resources/runtime/cli/bin/dsh.cmd')) && existsSync(join(p,'DeepSeek Harness.exe')))
const args = process.argv.slice(2)
const restore = args.includes('--restore-store')

function verify() {
  const actual = readJson(join(pkg,'package.json')).version
  if (actual !== (restore ? previous : version)) throw Error('安装结果不符，当前版本为 '+actual)
  const manifest = readJson(join(pkg,'desktop/bridge-manifest.json'))
  if (manifest.version !== actual) throw Error('桌面桥版本不符')
  for (const [file,hash] of Object.entries(manifest.files)) {
    if (sha(join(pkg,'desktop',file)) !== hash) throw Error('桌面组件校验失败，文件为 '+file)
  }
  if (!restore) {
    const report = readJson(join(root,'output/companion-verification-v'+version.replaceAll('.','')+'/package-results.json'))
    if (sha(archive) !== report.sha256 || report.petIds.length !== 19) throw Error('安装包与验收记录不符')
    for (const file of report.files) if (!existsSync(join(pkg,file))) throw Error('安装缺少 '+file)
    for (const file of ['lib/index.js','lib/client.js','desktop/overlay.js']) {
      if (sha(join(pkg,file)) !== sha(join(root,file))) throw Error('版本不一致，文件为 '+file)
    }
  }
  console.log('桌宠 '+actual+' 安装校验通过，可以重新打开 DSH。')
}

function run() {
  if (args.includes('--verify')) return verify()
  if (!app) throw Error('未找到 DeepSeek Harness 桌面安装目录。')
  if (!existsSync(join(profile,'package.json'))) throw Error('请先打开一次 DSH，初始化 desktop 配置。')
  if (!restore) {
    if (sha(archive) !== readFileSync(archive+'.sha256','utf8').trim().split(/\s+/)[0]) throw Error('本地安装包校验失败。')
    createRequire(import.meta.url)('../desktop/archive-support.cjs').loadPayload(root)
    console.log('桌宠 '+version+' 安装包校验通过。')
  }
  if (args.includes('--check')) return
  const tasks = execFileSync('tasklist.exe',['/fo','csv','/nh'],{windowsHide:true, encoding:'utf8'})
  if (/^"(DeepSeek Harness|DshPetDesktop)\.exe"/im.test(tasks)) {
    throw Error('请保存工作并从托盘完全退出 DSH 后再双击本安装器。未修改当前插件。')
  }
  if (!restore) console.log('请保留 output 中的本地安装包。切回商店版后可以恢复常规更新。')
  // Invoke the desktop CLI exactly as its bin/dsh.cmd does, without shell
  // interpolation of the package path. DSH manages the profile and lockfile.
  const cli = join(app,'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js')
  const spec = restore ? name+'@'+previous : name+'@file:'+archive.replaceAll('\\','/')
  execFileSync(join(app,'DeepSeek Harness.exe'),['--expose-internals',cli,'plugin','--profile','desktop','add',spec],{
    env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},windowsHide:true,stdio:'inherit'
  })
  verify()
}
try { run() } catch (error) { console.error(error.message);process.exitCode=1 }
