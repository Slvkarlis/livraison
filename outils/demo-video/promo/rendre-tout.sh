#!/bin/sh
# Rendu parallèle par segments puis assemblage sans réencodage.
# Usage : sh rendre-tout.sh <film> <duree> <nb_segments> <port_base>
film=$1; duree=$2; n=$3; base=$4
pas=$(python -c "print($duree/$n)")
i=0; liste=sortie/$film-segments.txt; : > $liste
while [ $i -lt $n ]; do
  a=$(python -c "print('%g' % round($i*$pas,4))"); b=$(python -c "print('%g' % round(($i+1)*$pas,4))")
  PORT=$((base+i)) node rendre.mjs $film video 60 $a $b > sortie/$film-log-$i.txt 2>&1 &
  echo "file '$film-muet-$a-$b.mp4'" >> $liste
  i=$((i+1))
done
wait
ffmpeg -loglevel error -y -f concat -safe 0 -i $liste -c copy sortie/$film-muet.mp4
python - "$film" <<'P'
import json,glob,sys
f=sys.argv[1]; g=[]; base=None
for p in sorted(glob.glob(f'sortie/{f}-reperes-*.json')):
    d=json.load(open(p,encoding='utf8')); g+=d['gestes']; base=d
base['gestes']=sorted(g,key=lambda e:e['t'])
json.dump(base,open(f'sortie/{f}-reperes.json','w',encoding='utf8'),indent=1)
print(f, len(g), 'gestes')
P
echo FIN $film
