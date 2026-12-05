#!/bin/bash
# Anadolu Tahtı canlı oyunu başlatır (sunucu + internet adresi + ekranlar)
cd "/Users/ridvan/code/canli-krallik/.claude/worktrees/canli-cok-oyunculu/canli" || exit 1
echo "⚜ Anadolu Tahtı başlıyor… Bu pencereyi oyun bitene kadar KAPATMA."
node baslat.mjs
