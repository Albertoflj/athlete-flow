#!/bin/bash

set -e

echo "Setting up Python virtual environment..."
python3 -m venv venv

echo "Activating virtual environment..."
source venv/bin/activate

echo "Installing dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

echo "Starting Python service..."
echo "Make sure your DATABASE_URL is set correctly"
export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public}"
export PYTHON_SERVICE_URL="http://localhost:8000"

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
