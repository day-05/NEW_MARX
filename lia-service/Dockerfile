FROM python:3.11-slim
WORKDIR /app
COPY lia-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY lia-service /app/lia-service
COPY docs/evidencias-ia/metricas.json /app/docs/evidencias-ia/metricas.json
WORKDIR /app/lia-service
EXPOSE 8001
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001", "--no-access-log"]
