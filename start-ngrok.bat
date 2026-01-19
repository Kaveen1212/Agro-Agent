@echo off
echo Starting ngrok tunnel for backend...
echo.
echo Make sure your backend server is running on port 8000!
echo.
ngrok http 8000 --log=stdout
