"""Battery Workshop Models — 45 tables across 12 modules."""

# Base
from app.models.base import Base, TimestampMixin

# Users & Tracking
from app.models.users import Worker, WorkLog, ActivityLog

# Core Inventory
from app.models.core_inventory import (
    ChemistryType, CellModel, MeasurementUnit, MaterialCategory, Material, PriceHistory,
)

# Supply Chain
from app.models.supply_chain import (
    Supplier, SupplierCell, SupplierMaterial, CellBatch, SupplierLedger,
)

# Pack Design
from app.models.design import PackTemplate, BomLine

# Customers
from app.models.customers import Customer, Quotation

# Orders
from app.models.orders import (
    WorkshopOrder, RepairDetail, OrderCellUsage, OrderMaterialUsage,
    OrderPhoto, OrderNote, Invoice,
)

# Payments
from app.models.payments import Payment

# Quality Assurance
from app.models.quality import CellTestBatch, PackTestResult, ScrapLog

# Warranty & After-sales
from app.models.warranty import WarrantyClaim, CustomerFeedback, CustomerContactLog

# Finance
from app.models.finance import (
    Partner, FinancialPeriod, CashTransaction, ExpensePreset, Expense,
    CapitalContribution, PartnerWithdrawal, MonthlySummary,
    DailyCashBalance, ProfitDistribution, DistributionConfig, TxnMethod,
    CapitalReduction, OverheadExpense, ProfitAllocationConfig, ReserveAccount,
    ProfitDistributionMaster, ProfitDistributionDetail
)

# Invoices
from app.models.invoices import SaleInvoice, InvoicePayment

# Fixed Assets
from app.models.fixed_assets import FixedAsset, DepreciationEntry

# Points System
from app.models.points import TaskPointsCatalog, EmployeeTaskLog

# Operations
from app.models.operations import EquipmentLog, InventoryTransaction, InventoryBatch, BatchConsumption

# Tasks
from app.models.tasks import Task

# Settings & Presets
from app.models.settings import AppSettings, RepairPreset

__all__ = [
    # Base
    "Base", "TimestampMixin",
    # Users (3)
    "Worker", "WorkLog", "ActivityLog",
    # Core (6)
    "ChemistryType", "CellModel", "MeasurementUnit", "MaterialCategory", "Material", "PriceHistory",
    # Supply (5)
    "Supplier", "SupplierCell", "SupplierMaterial", "CellBatch", "SupplierLedger",
    # Design (2)
    "PackTemplate", "BomLine",
    # Customers (2)
    "Customer", "Quotation",
    # Orders (7)
    "WorkshopOrder", "RepairDetail", "OrderCellUsage", "OrderMaterialUsage",
    "OrderPhoto", "OrderNote", "Invoice",
    # Payments (1)
    "Payment",
    # QA (3)
    "CellTestBatch", "PackTestResult", "ScrapLog",
    # Warranty (3)
    "WarrantyClaim", "CustomerFeedback", "CustomerContactLog",
    # Finance (17)
    "Partner", "FinancialPeriod", "CashTransaction", "ExpensePreset", "Expense",
    "CapitalContribution", "PartnerWithdrawal", "MonthlySummary",
    "DailyCashBalance", "ProfitDistribution", "DistributionConfig",
    "CapitalReduction", "OverheadExpense", "ProfitAllocationConfig", "ReserveAccount",
    "ProfitDistributionMaster", "ProfitDistributionDetail",
    # Invoices (2)
    "SaleInvoice", "InvoicePayment",
    # Fixed Assets (2)
    "FixedAsset", "DepreciationEntry",
    # Points System (2)
    "TaskPointsCatalog", "EmployeeTaskLog",
    # Operations (4)
    "EquipmentLog", "InventoryTransaction", "InventoryBatch", "BatchConsumption",
    # Tasks (1)
    "Task",
    # Settings (2)
    "AppSettings", "RepairPreset",
]
