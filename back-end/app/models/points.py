"""Points System: task_points_catalog, employee_task_log"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base


class TaskPointsCatalog(Base):
    """كتالوج المهام وأوزانها بالنقاط — ديناميكي من الإعدادات."""
    __tablename__ = "task_points_catalog"

    id = Column(Integer, primary_key=True)
    task_name = Column(String(200), nullable=False)           # "تجميع بطارية صغيرة"
    description = Column(Text, nullable=True)                  # "لحام وتجميع وتقفيل"
    points = Column(Numeric(6, 2), nullable=False)             # 1.0 نقطة
    unit_label = Column(String(50), default="للمهمة")           # "للبطارية" / "للمشوار" / "شهرياً"
    category = Column(String(50), nullable=True)               # "تجميع" / "مشتريات" / "تسويق" / "إدارة"
    is_active = Column(Boolean, default=True, nullable=False)
    effective_from = Column(Date, nullable=False)               # تاريخ سريان الوزن
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    created_by_worker = relationship("Worker", foreign_keys=[created_by])
    task_logs = relationship("EmployeeTaskLog", back_populates="catalog_entry")


class EmployeeTaskLog(Base):
    """سجل نقاط يومي لكل موظف — مرتبط بالطلبات."""
    __tablename__ = "employee_task_log"

    id = Column(Integer, primary_key=True)
    worker_id = Column(Integer, ForeignKey("worker.id"), nullable=False)
    catalog_id = Column(Integer, ForeignKey("task_points_catalog.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=True)  # ربط بالطلب لو متعلق

    quantity = Column(Integer, default=1, nullable=False)       # كم مرة تمت المهمة
    earned_points = Column(Numeric(8, 2), nullable=False)       # = quantity × catalog.points
    notes = Column(Text, nullable=True)                         # "قفلت 10 بطاريات 12V"
    logged_date = Column(Date, nullable=False)

    approved_by = Column(Integer, ForeignKey("worker.id"), nullable=True)  # اعتماد شريك آخر
    is_approved = Column(Boolean, default=False, nullable=False)
    approved_at = Column(DateTime, nullable=True)

    # Relationships
    worker = relationship("Worker", foreign_keys=[worker_id])
    catalog_entry = relationship("TaskPointsCatalog", back_populates="task_logs")
    order = relationship("WorkshopOrder")
    approver = relationship("Worker", foreign_keys=[approved_by])
