# Draws the pixel icon of the game (palisade + torches + shield) -> icon.ico
# No external files needed: the icon is painted pixel by pixel.
Add-Type -AssemblyName System.Drawing
$b = New-Object System.Drawing.Bitmap 32, 32
$g = [System.Drawing.Graphics]::FromImage($b)

function Px($x, $y, $w, $h, $c) {
  $br = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($c))
  $g.FillRectangle($br, $x, $y, $w, $h)
  $br.Dispose()
}

# night sky
Px 0 0 32 32 '#0e1530'
# stars
foreach ($s in @(@(4, 3), @(9, 6), @(15, 2), @(22, 6), @(27, 10), @(12, 9), @(6, 10), @(19, 4))) {
  Px $s[0] $s[1] 1 1 '#f2ead8'
}
# moon
Px 24 3 5 5 '#f2ead8'
Px 27 3 2 5 '#c9cfd6'
# ground
Px 0 27 32 5 '#241a10'
# palisade posts
for ($x = 0; $x -lt 32; $x += 3) {
  Px $x 14 2 13 '#6e4823'
  Px $x 14 1 13 '#a06c38'
  Px $x 12 2 2 '#4a2f16'
}
# tall gate posts + beam
Px 13 9 3 18 '#4a2f16'
Px 22 9 3 18 '#4a2f16'
Px 12 11 10 2 '#6e4823'
# torch flames
Px 11 7 2 3 '#f0c050'
Px 11 6 2 2 '#e2543e'
Px 25 7 2 3 '#f0c050'
Px 25 6 2 2 '#e2543e'
# shield with gold boss
Px 15 20 6 7 '#4a76b0'
Px 16 21 4 5 '#31517c'
Px 17 22 2 3 '#f0c050'
# crossed swords
Px 11 19 1 9 '#c9cfd6'
Px 24 19 1 9 '#c9cfd6'

$g.Dispose()
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ic = [System.Drawing.Icon]::FromHandle($b.GetHicon())
$fs = [System.IO.File]::Create((Join-Path $root 'icon.ico'))
$ic.Save($fs)
$fs.Close()
$b.Dispose()
Write-Host 'icon.ico created'
