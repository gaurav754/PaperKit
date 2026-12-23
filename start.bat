@echo off
cd /d "%~dp0"
where node >nul 2>&1
if %errorlevel%==0 (
  echo Open http://localhost:8000 in your browser.
  node server.cjs
  goto done
)
where py >nul 2>&1
if %errorlevel%==0 (
  echo Open http://localhost:8000 in your browser.
  py -m http.server 8000 --bind 127.0.0.1 --directory dist
  goto done
)
where python >nul 2>&1
if %errorlevel%==0 (
  echo Open http://localhost:8000 in your browser.
  python -m http.server 8000 --bind 127.0.0.1 --directory dist
  goto done
)
echo Please install Node.js or Python 3, then run this file again.
:done
pause
