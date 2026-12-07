# Captures the live home page at 3840x2160 (reduced motion, so the landing hero shows
# straight away) into out/landing-4k.png. The full-length preview cuts end on it.
# Run the site first:  npm run dev   (http://localhost:5173)
param([string]$Url = "http://localhost:5173/")

$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$out = Join-Path $PSScriptRoot "out\landing-4k.png"
$profileDir = Join-Path $env:TEMP "esweet-intro-edge"
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

& $edge --headless=new --disable-gpu --hide-scrollbars --force-prefers-reduced-motion `
  --user-data-dir="$profileDir" --window-size=1440,810 --force-device-scale-factor=2.6666667 `
  --virtual-time-budget=8000 --screenshot="$out" $Url
Write-Output "Saved $out"
