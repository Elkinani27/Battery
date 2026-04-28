# ⚡ Odra — نظام إدارة ورشة بطاريات الليثيوم

نظام متكامل لإدارة عمليات ورشة تجميع وصيانة بطاريات الليثيوم.

## 🏗️ هيكل المشروع

```
odra/
├── back-end/          # FastAPI + SQLAlchemy + PostgreSQL
│   ├── app/
│   │   ├── core/      # Config, Database, Security
│   │   ├── models/    # 18 SQLAlchemy models
│   │   ├── routers/   # 20 API routers
│   │   ├── schemas/   # Pydantic validation
│   │   ├── services/  # Business logic (Calculator)
│   │   └── utils/     # Financial utils, Activity logging
│   ├── alembic/       # Database migrations
│   ├── Dockerfile
│   └── DEPLOYMENT.md  # دليل النشر على Coolify
│
└── frontend/          # React 19 + Vite 8
    ├── src/
    │   ├── components/ # UI components (Layout, Cards, etc.)
    │   ├── contexts/   # Auth context
    │   ├── pages/      # 16 modules/pages
    │   ├── api.js      # Centralized API layer
    │   └── App.jsx     # Routes + Guards
    ├── Dockerfile
    └── nginx.conf
```

## 🔧 الموديولات

| الموديول | الوصف |
|----------|-------|
| **الطلبات** | دورة حياة كاملة (عربون → تشغيل → فحص → تسليم) |
| **المخزون** | خلايا + خامات + FIFO Batches + COGS |
| **المالية** | خزائن متعددة + مصاريف + رواتب + درج يومي |
| **الشركاء** | رأس مال + مسحوبات + توزيع أرباح |
| **الموردين** | حسابات جارية + مدفوعات |
| **العملاء** | CRM + سجل اتصالات |
| **الحاسبة** | حاسبة تقنية لتصميم حزم البطاريات |
| **الجودة** | اختبارات خلايا + اختبارات حزم + سكراب |
| **الضمان** | تتبع مطالبات الضمان |
| **المعدات** | صيانة معدات الورشة |

## 🛡️ الأمان

- JWT Authentication (Access + Refresh tokens)
- Role-Based Access Control (admin / sales / technician)
- bcrypt password hashing
- Rate limiting on login
- Security headers (XSS, CSRF, Clickjacking)
- CORS restricted

## 🚀 التشغيل المحلي

```bash
# Backend
cd back-end
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev
```

## 📦 النشر

راجع [DEPLOYMENT.md](./back-end/DEPLOYMENT.md) لدليل النشر الكامل على **Coolify**.
