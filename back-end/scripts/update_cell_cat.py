import sys
import os
from app.core.database import SessionLocal
from app.models.core_inventory import MaterialCategory

db = SessionLocal()
cat = db.query(MaterialCategory).filter(MaterialCategory.name == "Cell").first()
if cat:
    new_attrs = [a for a in cat.attributes if a["label"] not in ("nominal_voltage", "max_voltage", "min_voltage")]
    cat.attributes = new_attrs
    db.commit()
    print("Updated Cell category attributes.")
else:
    print("Cell category not found.")
db.close()
