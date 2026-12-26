#!/bin/sh
# Starter Jetkill: sørger for at der kører en webserver og åbner spillet i browseren.
# Med Node (node server.js) virker duel over netværk: andre computere på hjemmenettet kan
# åbne adressen, som serveren skriver. Uden Node bruges serve.py (kun på denne computer).
# Kan køres fra terminal eller fra genvejen "Jetkill" i app-oversigten.
# Serveren bliver kørende i baggrunden (den bruger næsten intet), så næste start er øjeblikkelig.
DIR="$(dirname "$(readlink -f "$0")")"
cd "$DIR" || exit 1

is_jetkill() { curl -s --max-time 1 "http://localhost:$1/" | grep -q '<title>Jetkill</title>'; }
has_net() { curl -s --max-time 1 "http://localhost:$1/net-info" | grep -q '"jetkill"'; }
HAVE_NODE=""
command -v node >/dev/null && HAVE_NODE=1

PORT=""
for p in 8100 8101 8102 8103 8104 8105; do
  if is_jetkill "$p" && [ -n "$HAVE_NODE" ] && ! has_net "$p"; then
    # en ældre serve.py uden netværk kører: skift til Node-serveren
    pkill -f "serve.py $p" 2>/dev/null
    sleep 0.3
  fi
  if is_jetkill "$p"; then PORT=$p; break; fi                       # kører allerede
  if ! curl -s --max-time 1 -o /dev/null "http://localhost:$p/"; then  # porten er ledig
    if [ -n "$HAVE_NODE" ]; then
      nohup node server.js "$p" >/dev/null 2>&1 &
    else
      nohup python3 serve.py "$p" >/dev/null 2>&1 &
    fi
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
      is_jetkill "$p" && break
      sleep 0.1
    done
    if is_jetkill "$p"; then PORT=$p; break; fi
  fi
done

if [ -z "$PORT" ]; then
  echo "Kunne ikke starte webserveren (porte 8100-8105 er optaget)." >&2
  command -v notify-send >/dev/null && notify-send "Jetkill" "Kunne ikke starte webserveren."
  exit 1
fi

echo "Jetkill: http://localhost:$PORT/"
xdg-open "http://localhost:$PORT/" >/dev/null 2>&1 &
