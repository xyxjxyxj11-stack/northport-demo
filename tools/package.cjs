'use strict';
const path=require('node:path'),fs=require('node:fs'),esbuild=require('esbuild'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
const runtime=process.argv.includes('--runtime');
const base=path.join(root,'build'),bundle=path.join(base,'北港纪元试玩版');
const app=runtime?path.join(root,'runtime'):path.join(bundle,'运行文件');
const mini=path.join(base,'北港纪元微信工程');
for(let loc of runtime?[app]:[bundle,app,mini])fs.mkdirSync(loc,{recursive:true});
function cp(a,b){fs.copyFileSync(a,b)}
if(!runtime)cp('public/index.html',path.join(bundle,'北港纪元.html'));
fs.mkdirSync(path.join(app,'public'),{recursive:true});cp('public/index.html',path.join(app,'public','index.html'));
const meta=esbuild.buildSync({entryPoints:['server/index.js'],bundle:true,platform:'node',format:'cjs',target:'node20',legalComments:'none',minify:true,
 metafile:true,outfile:path.join(app,'server.cjs')}).metafile;
const deps=new Map();
for(let src of Object.keys(meta.inputs)){
 if(!src.includes('node_modules/'))continue;
 const prefix=src.slice(0,src.lastIndexOf('node_modules/')+'node_modules/'.length);
 const name=src.slice(prefix.length).split('/')[0];if(deps.has(name))continue;
 const pkg=path.join(prefix,name);
 const version=JSON.parse(fs.readFileSync(path.join(pkg,'package.json'),'utf8')).version;
 const license=fs.readdirSync(pkg).find(f=>/^licen[cs]e/.test(f.toLowerCase()));
 if(!license)throw Error(name);
 deps.set(name,name+' '+version+'\n\n'+fs.readFileSync(path.join(pkg,license),'utf8'))
}
fs.writeFileSync(path.join(app,runtime?'THIRD-PARTY.txt':'第三方许可.txt'),Array.from(deps.values()).join('\n\n---------------\n\n'));
if(runtime){console.log('Updated runtime with '+deps.size+' third-party notices.');return;}
for(const f of ['game.js','game.json','project.config.json'])cp(path.join('game',f),path.join(mini,f));
fs.mkdirSync(path.join(mini,'assets'),{recursive:true});
for(let f of fs.readdirSync('game/assets'))if(/\.(jpg|png|mp3)$/.test(f))cp(path.join('game/assets',f),path.join(mini,'assets',f));
for(const lan of [false,true]){
 const cmd=['@echo off','setlocal','chcp 65001 >nul','cd /d "%~dp0"',
 'set "NP_NODE=node.exe"',
 'where.exe node.exe >nul 2>nul',
 'if errorlevel 1 set "NP_NODE=%USERPROFILE%\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\node\\bin\\node.exe"',
 '"%NP_NODE%" -e "process.exit(Number(process.versions.node.split(\'.\')[0]) >= 20 ? 0 : 1)" 2>nul',
 'if errorlevel 1 (','echo 联机需要 Node.js 20 或更新版本。离线版可以直接打开。','start "" "%~dp0北港纪元.html"','pause','exit /b 1',')',
 'echo 保持此窗口开启，关闭窗口即可结束联机。',
 '"%NP_NODE%" "%~dp0运行文件\\server.cjs" --open'+(lan?' --lan':''),
 'if errorlevel 1 (','echo 如已启动，请打开 http://127.0.0.1:'+(lan?'8733/phone':'8732/'),'pause',')','endlocal',''];
 fs.writeFileSync(path.join(bundle,lan?'局域网联机.cmd':'启动联机.cmd'),cmd.join('\r\n'))
}
cp('docs/试玩说明.txt',path.join(bundle,'先看这里.txt'));
const ps=[
 '$ErrorActionPreference = "Stop"',
 'Add-Type -AssemblyName System.IO.Compression',
 'Add-Type -AssemblyName System.IO.Compression.FileSystem',
 'foreach ($name in @("北港纪元试玩版", "北港纪元微信工程")) {',
 '  $folder = Join-Path -Path $PWD.Path -ChildPath $name',
 '  $archive = $folder + ".zip"',
 '  if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive -Force }',
 '  $zip = [System.IO.Compression.ZipFile]::Open($archive,[System.IO.Compression.ZipArchiveMode]::Create,[System.Text.Encoding]::UTF8)',
 '  try {',
 '    foreach ($f in Get-ChildItem -LiteralPath $folder -File -Recurse) {',
 '      $rel = $f.FullName.Substring($PWD.Path.Length+1).Replace([char]92,[char]47)',
 '      if ($rel -match "private|node_modules|[.]env|[.]data|[.]log$") { throw "Unexpected item in package" }',
 '      $null = [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$f.FullName,$rel,[System.IO.Compression.CompressionLevel]::Optimal)',
 '    }',
 '  } finally { $zip.Dispose() }',
 '  $entry = [System.IO.Compression.ZipFile]::OpenRead($archive)',
 '  try { Write-Output ($name + " " + $entry.Entries.Count + " files") } finally { $entry.Dispose() }',
 '}'
].join('\r\n');
const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{cwd:base,encoding:'utf8',windowsHide:true});
if(r.status!==0)throw Error(r.stderr);console.log('Built desktop and WeChat packages with '+deps.size+' third-party notices.');
