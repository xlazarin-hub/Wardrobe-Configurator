@echo off
setlocal
title Formify Wardrobe - Web Server

pushd "%~dp0web" || (
    echo Could not find the web folder next to this launcher.
    pause
    exit /b 1
)

node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 20 || (major === 20 && minor >= 9) ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 20.9 or newer from https://nodejs.org/ and run this launcher again.
    goto failed
)

if not exist "node_modules\next\dist\bin\next" (
    echo Installing the web dependencies. This may take a minute on the first run.
    call npm.cmd ci
    if errorlevel 1 goto failed
)

echo Starting the web app at http://localhost:3000
echo Leave this window open while using the browser or Unity. Press Ctrl+C to stop.
node "node_modules\next\dist\bin\next" dev --hostname 127.0.0.1 --port 3000
if errorlevel 1 goto failed

popd
exit /b 0

:failed
echo.
echo The web server could not start. Check the message above.
popd
pause
exit /b 1
