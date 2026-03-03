@echo off
echo ========================================
echo Agro-Agent Quick Setup Script
echo ========================================
echo.

echo Step 1: Starting Qdrant Docker container...
docker-compose up -d
if %errorlevel% neq 0 (
    echo ERROR: Failed to start Docker container
    echo Make sure Docker Desktop is running
    pause
    exit /b 1
)
echo ✅ Qdrant container started
echo.

echo Waiting for Qdrant to be ready...
timeout /t 5 /nobreak >nul
echo.

echo Step 2: Initializing Qdrant collections...
cd backend
call conda activate agro
python init_qdrant.py
if %errorlevel% neq 0 (
    echo ERROR: Failed to initialize Qdrant collections
    pause
    exit /b 1
)
echo ✅ Collections initialized
echo.

echo Step 3: Populating agricultural knowledge base...
python agent/tools/qdrant_tool.py
if %errorlevel% neq 0 (
    echo WARNING: Failed to populate knowledge base
    echo You can run this manually later: python agent/tools/qdrant_tool.py
)
echo.

echo ========================================
echo ✅ Setup Complete!
echo ========================================
echo.
echo Next steps:
echo 1. Start backend:  python server.py
echo 2. Start frontend: cd ../frontend ^&^& npm run dev
echo.
echo Press any key to exit...
pause >nul
