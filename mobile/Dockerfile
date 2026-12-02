# Serveurs Expo (client, partenaire, coursier) en conteneur, pour lancer-docker.bat (docker-compose.complet.yml).
# Le telephone (Expo Go) se connecte a l'IP du PC : REACT_NATIVE_PACKAGER_HOSTNAME est fournie par le script.
FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN npm ci --no-audit --no-fund
# Le role (client, partenaire ou livreur) est donne par la commande du service
ENTRYPOINT ["node", "scripts/demarrer-expo.cjs"]
