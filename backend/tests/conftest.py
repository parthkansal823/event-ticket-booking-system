import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parents[1] / ".env")

# Must run before any test imports the app, so that the app never connects to the dev database.
os.environ["DATABASE_URL"] = os.environ["TEST_DATABASE_URL"]
