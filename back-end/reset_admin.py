from app.core.database import SessionLocal
from app.models.users import Worker
from app.core.security import verify_password, hash_password

db = SessionLocal()
admin = db.query(Worker).filter(Worker.username == 'admin').first()
if admin:
    print("Hash in DB:", admin.pin_code)
    print("Is 1234?", verify_password('1234', admin.pin_code))
    
    # Let's reset it to 1234
    admin.pin_code = hash_password('1234')
    db.commit()
    print("Reset admin password to 1234!")
else:
    print("Admin not found!")
