# Service d'IA FleetPulse (docs/DOCKER.md). Les modeles .joblib sont montes dans /app/modeles (non copies dans l'image).
FROM python:3.12-slim
WORKDIR /app
# Meme version de scikit-learn que celle des notebooks (voir metriques_*.json, champ "sklearn") : --build-arg SKLEARN_VERSION=1.6.1
ARG SKLEARN_VERSION=""
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && if [ -n "$SKLEARN_VERSION" ]; then pip install --no-cache-dir "scikit-learn==$SKLEARN_VERSION"; fi
COPY fleetpulse_ia ./fleetpulse_ia
COPY entrainer.py .
ENV FLEETPULSE_MODELES=/app/modeles
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8090/sante', timeout=4)"
CMD ["uvicorn", "fleetpulse_ia.app:app", "--host", "0.0.0.0", "--port", "8090"]
