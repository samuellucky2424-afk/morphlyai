FROM alpine:3.23 AS upstream
RUN apk add --no-cache git ca-certificates \
    && git init /index && git -C /index fetch --depth 1 https://github.com/ahmia/ahmia-index.git 9b99b6da0c35cbf81d5820a2fd05697ce3aca5c5 \
    && git -C /index checkout --detach FETCH_HEAD \
    && git init /crawler && git -C /crawler fetch --depth 1 https://github.com/ahmia/ahmia-crawler.git b6a75e6beac41af20f0916975ef6c6bbaac6bc68 \
    && git -C /crawler checkout --detach FETCH_HEAD

FROM python:3.11-slim-bookworm AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY safety.py ahmia.py service.py onion-sources.json ./
COPY --from=upstream /index/mappings_tor.json /index/LICENSE /opt/ahmia-index/
USER 10001:10001
CMD ["uvicorn", "service:app", "--host", "0.0.0.0", "--port", "8310", "--no-access-log"]

FROM runtime AS crawler
USER root
RUN pip install --no-cache-dir Scrapy==2.14.2
COPY crawl.py ./
COPY --from=upstream /crawler/ahmia/ahmia/items.py ./ahmia_items.py
COPY --from=upstream /crawler/LICENSE /opt/ahmia-crawler/LICENSE
USER 10001:10001
CMD ["python", "crawl.py"]
