@echo off
:: ============================================================
:: QuantPulse AI — Launcher
:: Double-click this file to start everything.
:: ============================================================
title QuantPulse AI Launcher
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher.ps1"
