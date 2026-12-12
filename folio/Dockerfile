FROM python:3.12-slim-trixie
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 HOME=/home/folio
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer libreoffice-impress libreoffice-calc fonts-liberation fonts-crosextra-carlito ghostscript libgs-common libgomp1 && rm -rf /var/lib/apt/lists/* && useradd -m folio
WORKDIR /app
COPY requirements.txt .
RUN head -n 6 requirements.txt > /tmp/deps && pip install --no-cache-dir -r /tmp/deps gunicorn==23.0.0
COPY server.py render_app.py ./
COPY web/ web/
USER folio
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-10000} --workers 1 --threads 3 --timeout 135 render_app:app"]
