# Web responsable en conteneur, pour lancer-docker.bat (docker-compose.complet.yml).
# Contexte = racine du depot (.dockerignore) : le web importe du code de mobile/packages/shared/src.
# Application construite puis servie par "vite preview", qui relaie /api vers le backend (API_URL).
FROM node:24-alpine
WORKDIR /app/web-responsable
COPY web-responsable/package.json web-responsable/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web-responsable/ ./
COPY mobile/packages/shared/src /app/mobile/packages/shared/src
RUN npm run build
ENV API_URL=http://backend:8083
EXPOSE 5173
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
