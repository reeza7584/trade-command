Option Explicit

' TRADE COMMAND desktop launcher (Windows Script Host, no console window).
'
' - Reuses a TRADE COMMAND server that is already answering on port 4173.
' - Otherwise starts scripts\serve.mjs hidden, waits until it is ready, then
'   opens the app in a standalone Chrome/Edge app window using the normal
'   browser profile (so existing IndexedDB data and the service worker stay
'   on the same http://localhost:4173/ origin).
' - Needs no administrator rights.

Const APP_URL = "http://localhost:4173/"
' The app keeps the http://localhost:4173/ origin (existing browser data).
' Health checks use the IPv4 loopback address the local server binds to,
' which avoids a multi-second localhost IPv6 fallback delay when it is down.
Const HEALTH_URL = "http://127.0.0.1:4173/"
Const APP_MARKER = "TRADE COMMAND"
Const START_TIMEOUT_SECONDS = 30
Const POLL_INTERVAL_MS = 300
Const LOCK_STALE_SECONDS = 45
Const DIALOG_TITLE = "TRADE COMMAND"

Dim shell, fso, scriptDir, projectRoot, serverScript
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
projectRoot = fso.GetParentFolderName(scriptDir)
serverScript = fso.BuildPath(projectRoot, "scripts\serve.mjs")

Main

Sub Main()
  Dim lockHeld, nodePath, ready

  If Not fso.FileExists(serverScript) Then
    Fail "TRADE COMMAND could not find its local server script:" & vbCrLf & _
      serverScript & vbCrLf & vbCrLf & _
      "Keep the launcher folder inside the TRADE COMMAND project folder."
  End If

  ' Already running (started by this launcher or manually): just open the app.
  If IsAppServerRunning() Then
    LaunchApp
    Exit Sub
  End If

  ' Serialize startup so a quick double-click cannot start two servers.
  lockHeld = AcquireLock()
  If Not lockHeld Then
    If WaitForServer(START_TIMEOUT_SECONDS) Then
      LaunchApp
      Exit Sub
    End If
    Fail "Another TRADE COMMAND launch is still in progress, or the local " & _
      "server did not start." & vbCrLf & vbCrLf & _
      "Wait a few seconds and open the TRADE COMMAND desktop shortcut again."
  End If

  ' The lock is held, so no other launcher is starting a server. If a server
  ' appeared since the check above, the new node process exits harmlessly and
  ' WaitForServer below still sees the running app.
  nodePath = FindNode()
  If nodePath = "" Then
    ReleaseLock
    Fail "TRADE COMMAND needs Node.js 20.11 or newer, but node.exe was " & _
      "not found." & vbCrLf & vbCrLf & _
      "Install Node.js from https://nodejs.org/ and open the TRADE COMMAND " & _
      "desktop shortcut again."
  End If

  On Error Resume Next
  shell.CurrentDirectory = projectRoot
  shell.Run Quote(nodePath) & " " & Quote(serverScript), 0, False
  If Err.Number <> 0 Then
    On Error GoTo 0
    ReleaseLock
    Fail "TRADE COMMAND could not start its local server." & vbCrLf & vbCrLf & _
      "Try running this command in PowerShell to see the error:" & vbCrLf & _
      "node """ & serverScript & """"
  End If
  On Error GoTo 0

  ready = WaitForServer(START_TIMEOUT_SECONDS)
  ReleaseLock

  If Not ready Then
    FailServerStart
  End If

  LaunchApp
End Sub

' Returns True when the local server on port 4173 is answered by TRADE COMMAND.
Function IsAppServerRunning()
  Dim body, statusCode
  IsAppServerRunning = False

  If HttpGetText(HEALTH_URL, body, statusCode) Then
    If statusCode = 200 And InStr(1, body, APP_MARKER, 1) > 0 Then
      IsAppServerRunning = True
    End If
  End If
End Function

Function WaitForServer(timeoutSeconds)
  Dim deadline
  deadline = DateAdd("s", timeoutSeconds, Now)
  WaitForServer = False

  Do
    If IsAppServerRunning() Then
      WaitForServer = True
      Exit Function
    End If
    If Now >= deadline Then
      Exit Do
    End If
    WScript.Sleep POLL_INTERVAL_MS
  Loop
End Function

' Minimal synchronous HTTP GET for the local server. Tries WinHTTP in direct
' (no proxy) mode first and falls back to ServerXMLHTTP only if WinHTTP itself
' is unavailable. A refused connection is a normal "not running" result and is
' not retried here, which keeps startup from stalling on avoidable timeouts.
' Any HTTP response counts as a successful request; the caller checks statusCode.
Function HttpGetText(url, ByRef body, ByRef statusCode)
  Dim http

  body = ""
  statusCode = 0
  HttpGetText = False

  On Error Resume Next
  Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
  If Err.Number = 0 Then
    Err.Clear
    http.SetTimeouts 500, 500, 1000, 1000
    http.SetProxy 1
    If Err.Number = 0 Then
      Err.Clear
      http.Open "GET", url, False
      If Err.Number = 0 Then
        Err.Clear
        http.Send
        If Err.Number = 0 Then
          statusCode = http.Status
          body = http.ResponseText
          HttpGetText = True
        End If
        Err.Clear
        On Error GoTo 0
        Exit Function
      End If
    End If
  End If

  ' WinHTTP could not be created or configured (unusual); try MSXML instead.
  Err.Clear
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  If Err.Number = 0 Then
    Err.Clear
    http.setTimeouts 500, 500, 1000, 1000
    http.setProxy 1
    Err.Clear
    http.Open "GET", url, False
    Err.Clear
    http.Send
    If Err.Number = 0 Then
      statusCode = http.status
      body = http.responseText
      HttpGetText = True
    End If
  End If

  Err.Clear
  On Error GoTo 0
End Function

' Finds node.exe in common install locations or on PATH (hidden lookup).
Function FindNode()
  Dim candidates, candidate, tempFile, command, exitCode
  Dim stream, line, firstLine

  candidates = Array( _
    shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe", _
    shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\nodejs\node.exe", _
    shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\nodejs\node.exe" _
  )
  For Each candidate In candidates
    If fso.FileExists(candidate) Then
      FindNode = candidate
      Exit Function
    End If
  Next

  FindNode = ""
  tempFile = fso.BuildPath(fso.GetSpecialFolder(2), "TradeCommand-where-node.txt")

  On Error Resume Next
  If fso.FileExists(tempFile) Then fso.DeleteFile tempFile, True
  Err.Clear
  command = "cmd.exe /c where node > " & Quote(tempFile) & " 2>nul"
  exitCode = shell.Run(command, 0, True)
  If Err.Number = 0 And exitCode = 0 And fso.FileExists(tempFile) Then
    Set stream = fso.OpenTextFile(tempFile, 1, False)
    firstLine = ""
    Do Until stream.AtEndOfStream
      line = Trim(stream.ReadLine)
      If Len(line) > 0 And firstLine = "" Then
        firstLine = line
      End If
    Loop
    stream.Close
    If firstLine <> "" And fso.FileExists(firstLine) Then
      FindNode = firstLine
    End If
  End If
  If fso.FileExists(tempFile) Then fso.DeleteFile tempFile, True
  Err.Clear
  On Error GoTo 0
End Function

' Prefers Chrome, then Edge; falls back to an empty string.
Function FindBrowser()
  Dim candidates, candidate

  candidates = Array( _
    shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe", _
    shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Google\Chrome\Application\chrome.exe", _
    shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Google\Chrome\Application\chrome.exe", _
    shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe", _
    shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Microsoft\Edge\Application\msedge.exe", _
    shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Microsoft\Edge\Application\msedge.exe" _
  )
  For Each candidate In candidates
    If fso.FileExists(candidate) Then
      FindBrowser = candidate
      Exit Function
    End If
  Next
  FindBrowser = ""
End Function

Sub LaunchApp()
  Dim browser

  browser = FindBrowser()

  On Error Resume Next
  If browser <> "" Then
    ' --app opens a standalone window without tabs or address bar. The normal
    ' browser profile is used deliberately to preserve existing app data.
    shell.Run Quote(browser) & " --app=" & APP_URL, 1, False
    If Err.Number = 0 Then
      On Error GoTo 0
      Exit Sub
    End If
    Err.Clear
  End If

  ' Last resort: default browser tab.
  shell.Run APP_URL, 1, False
  If Err.Number <> 0 Then
    On Error GoTo 0
    Fail "TRADE COMMAND is running, but its window could not be opened." & _
      vbCrLf & vbCrLf & "Open this address in your browser manually:" & _
      vbCrLf & APP_URL
  End If
  On Error GoTo 0
End Sub

Sub FailServerStart()
  Dim body, statusCode

  If HttpGetText(HEALTH_URL, body, statusCode) Then
    Fail "Port 4173 is already in use by another application, so the TRADE " & _
      "COMMAND server could not start." & vbCrLf & vbCrLf & _
      "Close the application using port 4173 and open the TRADE COMMAND " & _
      "desktop shortcut again."
  Else
    Fail "The TRADE COMMAND local server did not become ready within " & _
      START_TIMEOUT_SECONDS & " seconds." & vbCrLf & vbCrLf & _
      "Check that Node.js 20.11 or newer is installed, then try again." & _
      vbCrLf & vbCrLf & _
      "For details, run this in PowerShell:" & vbCrLf & _
      "cd """ & projectRoot & """" & vbCrLf & _
      "node scripts\serve.mjs"
  End If
End Sub

' Cross-process startup lock kept in the current user's temp folder. A stale
' lock (for example from a crashed launcher) is ignored after 45 seconds.
Function LockPath()
  LockPath = fso.BuildPath(fso.GetSpecialFolder(2), "TradeCommand-launch.lock")
End Function

Function AcquireLock()
  Dim path, stream, age

  AcquireLock = False
  path = LockPath()

  On Error Resume Next
  If fso.FileExists(path) Then
    age = DateDiff("s", fso.GetFile(path).DateLastModified, Now)
    If age > LOCK_STALE_SECONDS Or age < -60 Then
      fso.DeleteFile path, True
    End If
  End If

  Err.Clear
  Set stream = fso.CreateTextFile(path, False, True)
  If Err.Number <> 0 Then
    Err.Clear
    Exit Function
  End If
  stream.WriteLine Now
  stream.Close
  On Error GoTo 0
  AcquireLock = True
End Function

Sub ReleaseLock()
  Dim path
  path = LockPath()
  On Error Resume Next
  If fso.FileExists(path) Then fso.DeleteFile path, True
  Err.Clear
  On Error GoTo 0
End Sub

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function

Sub Fail(message)
  MsgBox message, vbCritical, DIALOG_TITLE
  WScript.Quit 1
End Sub
