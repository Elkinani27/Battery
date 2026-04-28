# 🚀 دليل نشر Odra على Coolify

## المتطلبات
- VPS مع Coolify مُثبّت ومُشغّل
- Git repository (GitHub / GitLab / أي مصدر)

---

## الخطوة 1: رفع الكود على Git

```bash
# تأكد إن كل شيء متحدث
git add -A
git commit -m "Odra v1.0 — ready for production"
git push origin main
```

---

## الخطوة 2: إعداد قاعدة البيانات (PostgreSQL)

1. في Coolify → **Resources** → **New Resource** → **Database** → **PostgreSQL**
2. اضبط الإعدادات:
   - **Database Name:** `odra_db`
   - **Username:** `odra`
   - **Password:** (ولّد كلمة مرور قوية)
3. اضغط **Deploy**
4. انسخ **Internal URL** — ستحتاجه في الخطوة التالية
   - الشكل: `postgresql://odra:PASSWORD@CONTAINER_ID:5432/odra_db`

---

## الخطوة 3: نشر Backend (FastAPI)

1. في Coolify → **Resources** → **New Resource** → **Application**
2. اختر المصدر (GitHub etc.) → اختر الـ repository
3. اضبط:
   - **Build Pack:** `Dockerfile`
   - **Base Directory:** `/back-end`
   - **Port:** `8000`
4. في **Environment Variables** أضف:

```env
DATABASE_URL=postgresql+psycopg://odra:YOUR_PASSWORD@CONTAINER_ID:5432/odra_db
SECRET_KEY=اكتب_مفتاح_عشوائي_قوي_هنا
APP_NAME=Odra
DEBUG=false
CORS_ORIGINS=https://your-frontend-domain.com
```

> 💡 **لتوليد SECRET_KEY قوي:**
> ```bash
> python3 -c "import secrets; print(secrets.token_hex(32))"
> ```

5. اضغط **Deploy**

### بعد أول Deploy — تشغيل Migrations:
اذهب لـ **Terminal** في Coolify (أو SSH):
```bash
# تطبيق بنية الداتابيز
alembic upgrade head

# تعبئة البيانات الأساسية (أول مرة فقط)
python seed_categories.py
```

---

## الخطوة 4: نشر Frontend (React/Vite)

1. في Coolify → **Resources** → **New Resource** → **Application**
2. اختر نفس الـ repository
3. اضبط:
   - **Build Pack:** `Dockerfile`
   - **Base Directory:** `/frontend`
   - **Port:** `80`
4. في **Build Arguments** أضف:

```
VITE_API_URL=https://your-backend-domain.com/api
```

> 💡 لو عايز الـ Frontend والـ Backend على نفس الدومين:
> - Frontend: `https://odra.example.com`
> - Backend: `https://api.odra.example.com`
> - اضبط `VITE_API_URL=https://api.odra.example.com/api`

5. اضغط **Deploy**

---

## الخطوة 5: إعداد الدومين في Coolify

### Backend:
1. اذهب لـ **Settings** → **Domains**
2. أضف: `api.odra.example.com`
3. فعّل **HTTPS** (Coolify يدعم Let's Encrypt تلقائياً)

### Frontend:
1. اذهب لـ **Settings** → **Domains**
2. أضف: `odra.example.com`
3. فعّل **HTTPS**

---

## الخطوة 6: إنشاء أول مستخدم Admin

ادخل Terminal الـ Backend في Coolify وشغّل:

```python
python3 -c "
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.users import Worker, WorkerRole

db = SessionLocal()

# تحقق إن مفيش admin موجود
existing = db.query(Worker).filter(Worker.role == WorkerRole.admin).first()
if existing:
    print(f'Admin already exists: {existing.username}')
else:
    admin = Worker(
        name='المدير',
        username='admin',
        pin_code=hash_password('1234'),  # ← غيّر الرقم ده!
        role=WorkerRole.admin,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    print(f'Admin created: username=admin, PIN=1234')
    print('⚠️  غيّر الـ PIN من الإعدادات فوراً!')

db.close()
"
```

---

## الخطوة 7: التحقق النهائي ✅

```bash
# 1. Health Check
curl https://api.odra.example.com/health
# Expected: {"status":"ok","app":"Odra"}

# 2. Swagger يجب أن يكون مخفي
curl https://api.odra.example.com/docs
# Expected: 404

# 3. Security Headers
curl -I https://api.odra.example.com/api/auth/login
# تحقق من: X-Content-Type-Options, X-Frame-Options, etc.

# 4. Frontend
# افتح https://odra.example.com في المتصفح
# يجب أن تظهر صفحة تسجيل الدخول
```

---

## 🔄 التحديثات المستقبلية

مع Coolify، أي `git push` للـ main branch سيُطلق build + deploy تلقائي (لو فعّلت Auto Deploy).

```bash
# عدّل الكود
git add -A && git commit -m "fix: XYZ"
git push origin main
# Coolify يبني وينشر تلقائياً ✨
```

---

## 📋 النسخ الاحتياطي

### يدوي:
في Terminal الـ PostgreSQL container:
```bash
pg_dump -U odra odra_db > backup_$(date +%Y%m%d).sql
```

### تلقائي (موصى به):
1. Coolify → PostgreSQL Resource → **Backups**
2. فعّل **Scheduled Backups**
3. اختر S3 / Local storage

---

## 🏗️ هيكل الـ Deployment

```
Coolify
├── PostgreSQL (odra_db)
├── Backend (FastAPI → port 8000)
│   └── Domain: api.odra.example.com
└── Frontend (Nginx → port 80)
    └── Domain: odra.example.com
```

> [!NOTE]
> Coolify يتولى تلقائياً:
> - **SSL/HTTPS** (Let's Encrypt)
> - **Reverse Proxy** (Traefik)
> - **Docker Networking** (الربط بين الخدمات)
> - **Auto-Restart** عند السقوط
> - **Logs** مركزية
