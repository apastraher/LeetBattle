#!/bin/sh
# Este envoltorio es parte de la imagen del juez, de solo lectura.
# Reserva los estados 124/137 para timeout: System.exit(124) también es
# un error de ejecución, no una prueba de que se agotó el tiempo.
java -Xms16m -Xmx128m -Xss256k \
  -XX:ActiveProcessorCount=1 -XX:+UseSerialGC \
  -XX:MaxMetaspaceSize=64m -XX:ReservedCodeCacheSize=32m \
  -XX:+DisableAttachMechanism -XX:-UsePerfData \
  -cp /solution.jar Main
status=$?
if [ "$status" -eq 0 ]; then
  exit 0
fi
exit 42
