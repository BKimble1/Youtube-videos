param([Parameter(Mandatory=$true)][string]$GoogleClientJson)
$ErrorActionPreference = "Stop"
$clientPath = (Resolve-Path $GoogleClientJson).Path
$folder = Join-Path $env:LOCALAPPDATA "FGW-Channel-Setup"
New-Item -ItemType Directory -Force $folder | Out-Null
$base = "https://raw.githubusercontent.com/BKimble1/Youtube-videos/claude/fgw-channel-production/Future_Got_Weird/channel_production"
foreach ($file in @("connect.py", "publish.py", "package.py", "requirements.txt")) {
    Invoke-WebRequest "$base/$file" -OutFile (Join-Path $folder $file)
}
Get-Command gh -ErrorAction Stop | Out-Null
Get-Command py -ErrorAction Stop | Out-Null
& gh auth status 2>$null
if ($LASTEXITCODE -ne 0) { & gh auth login }
if ($LASTEXITCODE -ne 0) { throw "GitHub login did not complete." }
& py -3 -m venv (Join-Path $folder "venv")
if ($LASTEXITCODE -ne 0) { throw "Install Python 3.11 or newer." }
$python = Join-Path $folder "venv/Scripts/python.exe"
& $python -m pip install -r (Join-Path $folder "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "Python setup failed." }
& $python (Join-Path $folder "connect.py") $clientPath
if ($LASTEXITCODE -ne 0) { throw "Connection did not finish. Follow the message above." }
