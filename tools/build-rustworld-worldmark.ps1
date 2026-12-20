$ErrorActionPreference = 'Stop'

# Original programmatic artwork for GreyLine. No third-party image, font file, or mark is bundled.
Add-Type -AssemblyName System.Drawing

$sourceSize = [System.Drawing.Size]::new(448, 68)
$source = [System.Drawing.Bitmap]::new($sourceSize.Width, $sourceSize.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($source)
$graphics.Clear([System.Drawing.Color]::Transparent)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

$family = [System.Drawing.FontFamily]::new('Arial Black')
$format = [System.Drawing.StringFormat]::GenericTypographic
$path = [System.Drawing.Drawing2D.GraphicsPath]::new()
$fontSize = 72.0

do {
    $path.Reset()
    $path.AddString('RUSTWORLD', $family, [int][System.Drawing.FontStyle]::Bold, $fontSize, [System.Drawing.PointF]::new(0, 0), $format)
    $bounds = $path.GetBounds()
    if ($bounds.Width -gt 432 -or $bounds.Height -gt 58) { $fontSize -= 1 }
} while (($bounds.Width -gt 432 -or $bounds.Height -gt 58) -and $fontSize -gt 20)

$centerX = ($sourceSize.Width - $bounds.Width) / 2 - $bounds.X
$top = 4 - $bounds.Y
$position = [System.Drawing.Drawing2D.Matrix]::new()
$position.Translate([single]$centerX, [single]$top)
$path.Transform($position)
$position.Dispose()
$bounds = $path.GetBounds()

for ($step = 8; $step -ge 1; $step--) {
    $extrusion = [System.Drawing.Drawing2D.Matrix]::new()
    $extrusion.Translate([single]($step * 0.45), [single]($step * 0.35))
    $side = $path.Clone()
    $side.Transform($extrusion)
    $shade = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 35 + $step * 2, 37 + $step * 2, 39 + $step * 2))
    $graphics.FillPath($shade, $side)
    $shade.Dispose()
    $side.Dispose()
    $extrusion.Dispose()
}

$outline = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 10, 11, 12), 3)
$outline.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Bevel
$graphics.DrawPath($outline, $path)
$outline.Dispose()

$bounds = $path.GetBounds()
$fill = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $bounds,
    [System.Drawing.Color]::FromArgb(255, 232, 233, 230),
    [System.Drawing.Color]::FromArgb(255, 112, 116, 119),
    [System.Drawing.Drawing2D.LinearGradientMode]::Vertical
)
$graphics.FillPath($fill, $path)
$fill.Dispose()

$clipState = $graphics.Save()
$graphics.SetClip($path)
$facets = @(
    @{ x = 28; y = 8; w = 72; h = 38; r = 248; g = 249; b = 245 },
    @{ x = 92; y = 11; w = 96; h = 41; r = 186; g = 190; b = 192 },
    @{ x = 170; y = 5; w = 80; h = 44; r = 235; g = 237; b = 235 },
    @{ x = 236; y = 14; w = 78; h = 39; r = 147; g = 151; b = 154 },
    @{ x = 300; y = 7; w = 90; h = 45; r = 218; g = 220; b = 219 },
    @{ x = 370; y = 10; w = 56; h = 36; r = 173; g = 177; b = 180 }
)
foreach ($facet in $facets) {
    $facetBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(75, $facet.r, $facet.g, $facet.b))
    $points = [System.Drawing.Point[]]@(
        [System.Drawing.Point]::new($facet.x, $facet.y),
        [System.Drawing.Point]::new($facet.x + $facet.w, $facet.y + 4),
        [System.Drawing.Point]::new($facet.x + [int]($facet.w * 0.62), $facet.y + $facet.h)
    )
    $graphics.FillPolygon($facetBrush, $points)
    $facetBrush.Dispose()
}
$graphics.Restore($clipState)

$highlight = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(180, 246, 247, 244), 0.8)
$graphics.DrawPath($highlight, $path)
$highlight.Dispose()

$scarShadow = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 27, 8, 8), 4.5)
$graphics.DrawLine($scarShadow, 0, 39, 448, 39)
$scarShadow.Dispose()
$scar = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 196, 38, 29), 3)
$graphics.DrawLine($scar, 0, 37, 448, 37)
$scar.Dispose()

$output = [System.Drawing.Bitmap]::new(1792, 272, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$outputGraphics = [System.Drawing.Graphics]::FromImage($output)
$outputGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$outputGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$outputGraphics.DrawImage($source, [System.Drawing.Rectangle]::new(0, 0, 1792, 272))

$outputPath = Join-Path $PSScriptRoot '..\assets\rustworld-worldmark.png'
$output.Save([System.IO.Path]::GetFullPath($outputPath), [System.Drawing.Imaging.ImageFormat]::Png)

$outputGraphics.Dispose()
$output.Dispose()
$graphics.Dispose()
$source.Dispose()
$path.Dispose()
$family.Dispose()

Write-Output ('Created ' + [System.IO.Path]::GetFullPath($outputPath))
