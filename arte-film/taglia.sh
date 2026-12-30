#!/usr/bin/env bash
# Taglia i due filmati originali nelle scene della sezione Background.
# I disegni a inchiostro della scheda li genera inchiostro.py.
# Uso: arte-film/taglia.sh gliecia.mov maschere.mov storyboard.jpg
# Le scene «ciclo» vanno avanti e poi indietro, così ripartono senza stacco.
set -euo pipefail
A=$1; B=$2; S=$3; O=public/film
enc=(-an -c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart -r 24)
ciclo() { # nome sorgente inizio durata larghezza crf
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$2" -filter_complex "[0:v]fps=24,scale=$5:-2,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]" -map '[v]' "${enc[@]}" -crf "$6" "$O/$1.mp4"; }
scena() { ffmpeg -v error -y -ss "$3" -t "$4" -i "$2" -vf "fps=24,scale=$5:-2" "${enc[@]}" -crf "$6" "$O/$1.mp4"; }
posa() { ffmpeg -v error -y -ss "$3" -i "$2" -frames:v 1 -vf "scale=$4:-2" -quality 82 "$O/$1.webp"; }

ciclo ritratto  "$A" 10.05 3.9 1600 25 & posa ritratto  "$A" 12.6 1600 &
ciclo tempio    "$A" 0.1   2.7 1280 26 & posa tempio    "$A" 2.4  1280 &
ciclo clessidra "$A" 3.0   1.9 1280 26 & posa clessidra "$A" 4.5  1280 &
ciclo ombra     "$B" 11.0  4.0 910 23 & posa ombra     "$B" 13   910 &
wait
posa occhio    "$B" 1.0  910 &
scena volti     "$B" 22.0  2.9 910 24 & posa volti     "$B" 23.0 910 &
wait
# I film interi, con l'audio. In «maschere» ogni stacco è un fotogramma chiave: le tavole partono subito.
ffmpeg -v error -y -i "$A" -vf scale=1280:-2 -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$O/film-gliecia.mp4" &
ffmpeg -v error -y -i "$B" -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -force_key_frames 0,1.5,3,4,5,5.95,8.5,10.05,17.5,18.9,20.5,22,23.55,25.7 -c:a aac -b:a 128k -movflags +faststart "$O/film-maschere.mp4" &
# Storyboard: 14 tavole su due colonne.
i=0
for y in 4 348 692 1036 1380 1724 2068; do for x in 3 517; do i=$((i+1))
  ffmpeg -v error -y -i "$S" -vf "crop=508:334:$x:$y" -frames:v 1 -quality 78 "$O/tavole/$i.webp"
done; done
wait
