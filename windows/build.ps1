# Builds the Windows wallpapers into dist/: one folder and one zip for Lively
# Wallpaper, one of each for Wallpaper Engine. Needs only PowerShell.
#
#   pwsh windows/build.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$scene = Join-Path $root 'scene/scene.mjs'
$types = Join-Path $root 'scene/scene.d.mts'
$dist = Join-Path $root 'dist'

if (-not (Test-Path $scene)) {
    throw "The scene is missing. Fetch it with: git submodule update --init"
}

# Both apps open the page from a file, where a browser loads no modules. So the
# scene's one module becomes one plain script that sets window.Scene: its `export`
# words are taken off, and what they named is handed back from a function around it.
$source = [IO.File]::ReadAllText($scene)
$names = [regex]::Matches($source, '(?m)^export (?:const|function) (\w+)') | ForEach-Object { $_.Groups[1].Value }
$plain = [regex]::Replace($source, '(?m)^export (?=(?:const|function) )', '')

# That only works while the scene exports nothing but constants and functions and
# imports nothing. Stop if it has come to do otherwise, or if the names found are not
# the ones its types declare.
if ($plain -match '(?m)^\s*(export|import)\b') {
    throw "scene.mjs has an export or import that this script does not handle: $($Matches[0])"
}
$declared = [regex]::Matches([IO.File]::ReadAllText($types), '(?m)^export declare (?:const|function) (\w+)') | ForEach-Object { $_.Groups[1].Value }
$differ = Compare-Object ($names | Sort-Object) ($declared | Sort-Object)
if ($differ) {
    throw "The exports found in scene.mjs are not those in scene.d.mts: $(($differ | ForEach-Object { $_.InputObject }) -join ', ')"
}

$script = "// Made from the scene's scene.mjs by windows/build.ps1. Do not edit.`n" +
    "window.Scene = (function () {`n'use strict'`n" + $plain +
    "`nreturn { " + ($names -join ', ') + " }`n})()`n"

$version = (Get-Content (Join-Path $root 'plasma/package/metadata.json') -Raw | ConvertFrom-Json).KPlugin.Version

if (Test-Path $dist) {
    Remove-Item $dist -Recurse -Force
}

$hosts = @{ 'lively' = 'lively'; 'wallpaper-engine' = 'wallpaper-engine' }
foreach ($name in $hosts.Keys) {
    $out = Join-Path $dist $name
    New-Item -ItemType Directory -Force $out | Out-Null
    Copy-Item (Join-Path $PSScriptRoot 'src/*') $out
    Copy-Item (Join-Path $PSScriptRoot "$($hosts[$name])/*") $out
    Copy-Item (Join-Path $PSScriptRoot 'preview.png') $out
    [IO.File]::WriteAllText((Join-Path $out 'scene.js'), $script, (New-Object Text.UTF8Encoding $false))
    $zip = Join-Path $dist "smoky-mountain-$name-$version.zip"
    Compress-Archive -Path (Join-Path $out '*') -DestinationPath $zip
    Write-Host "Built $zip"
}
