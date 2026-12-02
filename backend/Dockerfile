# Backend FleetPulse en conteneur, pour lancer-docker.bat (machine avec Docker seulement).
# Le developpement quotidien se fait hors Docker (demarrer-tout.bat) : ce fichier n'est utilise
# que par docker-compose.complet.yml.

# 1) Compilation avec Maven et Java 25
FROM maven:3.9-eclipse-temurin-25 AS compilation
WORKDIR /src
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -q -B dependency:go-offline || true
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -q -B -DskipTests package \
 && cp target/livraison-*.jar /livraison.jar

# 2) Execution avec le seul JRE
FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=compilation /livraison.jar /app/livraison.jar
EXPOSE 8083
# Pret quand le port 8083 repond (pas de curl dans l'image : /dev/tcp de bash)
HEALTHCHECK --interval=5s --timeout=3s --start-period=30s --retries=60 \
  CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8083' || exit 1
ENTRYPOINT ["java", "-Xms64m", "-Xmx768m", "-jar", "/app/livraison.jar", "--spring.jpa.show-sql=false"]
