FROM eclipse-temurin:21-jdk-jammy

# No se copia ningún reto, respuesta, código del servidor ni socket.
# Java y javac solo se ejecutan dentro de esta imagen.
RUN groupadd --gid 10001 contestant \
    && useradd --uid 10001 --gid 10001 --no-create-home contestant \
    && command -v timeout
COPY --chmod=0555 run-java.sh /usr/local/bin/leetbattle-run
USER 10001:10001
WORKDIR /work
CMD ["java", "-version"]
