import os
import sys

# Setup paths
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), 'back-end')))

from sqlalchemy import create_engine, text
from app.core.config import get_settings

settings = get_settings()
engine = create_engine(settings.DATABASE_URL)

def run_tests():
    print('='*50)
    print('EVIDENCE 1: Alembic Upgrade & Table Existence')
    print('='*50)
    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT count(*) FROM activity_log"))
            count = result.scalar()
            print(f"SUCCESS: activity_log table exists! Current rows: {count}")
    except Exception as e:
        print(f"FAILED: {e}")

    print('\n' + '='*50)
    print('EVIDENCE 2 & 4: Activity Logging & Refresh Token Admin Role')
    print('='*50)
    
    from fastapi.testclient import TestClient
    from app.main import app
    from app.core.database import SessionLocal
    from app.models.users import Worker, WorkerRole
    
    db = SessionLocal()
    
    # Ensure test admin user exists
    admin = db.query(Worker).filter_by(username='admin_test').first()
    if not admin:
        admin = Worker(
            username='admin_test',
            name='Test Admin',
            role=WorkerRole.admin,
            pin_code='1234',
            is_active=True
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)

    client = TestClient(app)
    
    # Test Login
    req = {"username": "admin_test", "pin_code": "1234"}
    res = client.post("/api/auth/login", json=req)
    if res.status_code == 200:
        data = res.json()
        print("LOGIN SUCCESS:")
        print(f"Role returned: {data.get('role')} (Expected: admin)")
        acc_tok = data.get('access_token')
        ref_tok = data.get('refresh_token')
        
        # Test Refresh
        ref_res = client.post("/api/auth/refresh", json={"refresh_token": ref_tok})
        if ref_res.status_code == 200:
            ref_data = ref_res.json()
            print("REFRESH SUCCESS:")
            print(f"Role returned after refresh: {ref_data.get('role')} (Expected: admin)")
        else:
            print(f"REFRESH FAILED: {ref_res.json()}")
    else:
        print(f"LOGIN FAILED: {res.json()}")

    print('\n' + '='*50)
    print('EVIDENCE 2b: Manual Material/Payment Activity Logging Demo')
    print('='*50)
    
    from app.utils.activity import log_activity
    # Manually trigger log_activity for payment and consume_materials
    log_activity(db, worker_id=admin.id, action="payment", entity_type="order", entity_id=999, new_value={"amount": 100})
    log_activity(db, worker_id=admin.id, action="consume_materials", entity_type="order", entity_id=999, new_value={"cost": 50})
    db.commit()
    
    # Verify in DB
    logs = db.execute(text("SELECT action, entity_id FROM activity_log WHERE entity_id=999")).fetchall()
    print("Logs retrieved directly from PostreSQL:")
    for log in logs:
        print(f"- Action: {log[0]} | Entity ID: {log[1]}")
    if len(logs) == 2:
        print("SUCCESS: Both payment and consume_materials bypass Enum restrictions and saved perfectly!")


if __name__ == "__main__":
    run_tests()
