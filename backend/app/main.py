from fastapi import FastAPI

from app.routers import auth

app = FastAPI(title="Event Ticket Booking System")
app.include_router(auth.router, prefix="/api")
