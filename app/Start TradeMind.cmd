@echo off
cd /d "%~dp0"
python inder.py --open
if errorlevel 1 pause
