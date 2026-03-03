@echo off
echo ============================================
echo   Agro-Agent - Starting All Services
echo ============================================
echo.

echo This will start:
echo 1. Backend server (Python FastAPI)
echo 2. Ngrok tunnel
echo.
echo Make sure you have:
echo - Python installed
echo - Ngrok installed and configured
echo - All dependencies installed (run setup-quick.bat first)
echo.

pause

echo.
echo Starting backend server...
start "Agro-Agent Backend" cmd /k "cd backend && python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload"

echo Waiting for backend to start...
timeout /t 5 /nobreak > nul

echo.
echo Starting ngrok tunnel...
start "Ngrok Tunnel" cmd /k "ngrok http 8000"

echo.
echo ============================================
echo   All services started!
echo ============================================
echo.
echo Backend: http://localhost:8000
echo Ngrok: Check the ngrok window for the public URL
echo.
echo IMPORTANT: Update frontend/.env with the ngrok URL
echo Example: VITE_API_URL=https://your-ngrok-url.ngrok-free.app
echo.
echo Then rebuild the frontend with: cd frontend && npm run build
echo.
pause
