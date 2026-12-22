# Kleiner lokaler Testserver: powershell -File tools/server.ps1
$root = Split-Path $PSScriptRoot; $l = New-Object Net.HttpListener; $l.Prefixes.Add('http://localhost:8123/'); $l.Start()
$mime = @{'.html'='text/html; charset=utf-8';'.js'='text/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.woff2'='font/woff2';'.svg'='image/svg+xml'}
while($l.IsListening){ $c = $l.GetContext(); $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath); if($p -eq '/'){$p='/index.html'}
  $f = [IO.Path]::GetFullPath((Join-Path $root $p.TrimStart('/')))
  $c.Response.Headers.Add('Cache-Control','no-store')
  if($f.StartsWith($root) -and $f -notmatch '\\\.git' -and (Test-Path $f -PathType Leaf)){ $b=[IO.File]::ReadAllBytes($f); $m=$mime[[IO.Path]::GetExtension($f)]; if($m){$c.Response.ContentType=$m}; $c.Response.OutputStream.Write($b,0,$b.Length) } else { $c.Response.StatusCode=404 }
  $c.Response.Close() }
