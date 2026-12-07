#!/bin/sh
# Bande-son + vidéo -> fichier final. Gain linéaire vers -14 LUFS (la dynamique du mixage est conservée),
# limiteur à -1,5 dBTP, AAC 256 kb/s.
film=$1; nom=$2
python audio.py $film || exit 1
I=$(ffmpeg -hide_banner -nostats -i sortie/$film-audio.wav -af ebur128=framelog=quiet -f null - 2>&1 | grep -E "^ +I:" | awk '{print $2}')
G=$(python -c "print(round(-14.6 - ($I), 2))")
mkdir -p ../videos/promo
ffmpeg -loglevel error -y -i sortie/$film-muet.mp4 -i sortie/$film-audio.wav \
  -af "volume=${G}dB,alimiter=limit=0.70:attack=3:release=60:level=disabled,aresample=48000" -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart ../videos/promo/$nom.mp4
echo "$nom : mixage $I LUFS, gain $G dB"
