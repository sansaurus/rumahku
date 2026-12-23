#!/bin/bash
# sheet.sh dir cols out
n=$(ls $1/*.png | wc -l); ffmpeg -y -v error -framerate 1 -pattern_type glob -i "$1/*.png" -vf "scale=432:-1,format=rgb24,tile=$2x$(( (n+$2-1)/$2 )):padding=8:color=red" -frames:v 1 $3
