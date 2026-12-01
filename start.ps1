# Avvia Antigravity col debug port (se non gia' attivo) e la stanza su http://localhost:3020
try { Invoke-RestMethod http://127.0.0.1:9222/json/version | Out-Null }
catch {
  Start-Process "$env:LOCALAPPDATA\Programs\Antigravity IDE\Antigravity IDE.exe" -ArgumentList '--remote-debugging-port=9222'
  Start-Sleep 12
}
Start-Process "http://localhost:3020"
node "$PSScriptRoot\server.mjs"
