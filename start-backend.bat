@echo off
echo ============================================
echo   Starting Agro-Agent Backend Server
echo ============================================
echo.

cd backend

echo Checking Python installation...
python --version
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ from https://www.python.org/
    pause
    exit /b 1
)

echo.
echo Starting FastAPI server on http://localhost:8000
echo.
echo The server will auto-reload when you make changes.
echo Press Ctrl+C to stop the server.
echo.

python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
