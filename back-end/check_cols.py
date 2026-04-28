from app.core.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    r = conn.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name='workshop_order' ORDER BY ordinal_position"))
    cols = [row[0] for row in r.fetchall()]
    print("Columns:", cols)
    print("series_count present:", "series_count" in cols)
    print("parallel_count present:", "parallel_count" in cols)
    print("total_cells present:", "total_cells" in cols)
    print("selling_price present:", "selling_price" in cols)
