import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from app.core.database import SessionLocal
from app.models.core_inventory import MaterialCategory, Material

db = SessionLocal()

# 1. Find the target category, or create it
target = db.query(MaterialCategory).filter(MaterialCategory.name == "خلايا البطاريات").first()
if not target:
    target = MaterialCategory(name="خلايا البطاريات", icon="battery")
    db.add(target)
    db.commit()
    db.refresh(target)

# 2. Find all duplicates
duplicates = db.query(MaterialCategory).filter(
    (MaterialCategory.name.ilike("%موقوف%")) |
    (MaterialCategory.name.ilike("%Cell%")) |
    (MaterialCategory.name.ilike("%خلايا%"))
).all()

# 3. Move materials and delete duplicates
for dup in duplicates:
    if dup.id != target.id:
        print(f"Moving materials from '{dup.name}' to '{target.name}'")
        db.query(Material).filter(Material.category_id == dup.id).update({"category_id": target.id})
        db.delete(dup)

db.commit()
print("Success! Categories consolidated into 'خلايا البطاريات'")
