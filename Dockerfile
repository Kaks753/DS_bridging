# DS Bridging Bootcamp — reproducible build environment
# Usage: docker build -t ds-bridging . && docker run --rm ds-bridging
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Build site to public/
CMD ["python", "scripts/build_site.py"]
