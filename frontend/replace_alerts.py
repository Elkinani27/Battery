import os
import re

def process_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    
    # 1. Imports
    if 'alert(' in content or 'window.confirm(' in content or 'customAlert(' in content or 'customConfirm(' in content:
        # Avoid duplicate imports
        if 'customAlert' not in content:
            # Figure out import path depth
            depth = filepath.count(os.sep) - 1 # from src
            path = '../' * depth + 'store/modalStore' if depth > 0 else './store/modalStore'
            content = f"import {{ customAlert, customConfirm }} from '{path}';\n" + content
    
    # 2. Simple alerts
    content = re.sub(r'\balert\(', 'customAlert(', content)
    content = content.replace('window.customAlert(', 'customAlert(')
    
    # 3. MonthlySettlement.jsx confirm
    if 'MonthlySettlement.jsx' in filepath:
        content = content.replace(
            "if (!window.confirm('هل أنت متأكد من اعتماد تصفية الشهر؟ سيتم توليد قيود نقدية وأسهم وتحديث الأرصدة تلقائياً لا رجوع فيه.')) return;",
            "customConfirm('هل أنت متأكد من اعتماد تصفية الشهر؟ سيتم توليد قيود نقدية وأسهم وتحديث الأرصدة تلقائياً لا رجوع فيه.', async () => {"
        )
        content = content.replace(
            "setSubmitting(false);\n    }\n  };",
            "setSubmitting(false);\n    }\n    });\n  };"
        )
        # Note: replace_alerts script might be tricky for nested blocks, let's use exact strings.
    
    # 4. InventorySettings.jsx confirm
    elif 'InventorySettings.jsx' in filepath:
        content = content.replace(
            "if (window.confirm(`هل أنت متأكد من حذف تصنيف \"${cat.name}\"؟`)) {",
            "customConfirm(`هل أنت متأكد من حذف تصنيف \"${cat.name}\"؟`, async () => {"
        )
        content = content.replace(
            "} catch (err) { customAlert(err.message); }\n    }",
            "} catch (err) { customAlert(err.message); }\n    });"
        )
        
    # 5. OrderDetail.jsx confirm
    elif 'OrderDetail.jsx' in filepath:
        content = content.replace(
            "if(!window.confirm(`هل أنت متأكد من إصدار فاتورة للطلب بقيمة ${sellingPrice} ج؟`)) return;\n    try {",
            "customConfirm(`هل أنت متأكد من إصدار فاتورة للطلب بقيمة ${sellingPrice} ج؟`, async () => {\n    try {"
        )
        content = content.replace(
            "} catch(err) { customAlert(err.message); }\n  };",
            "} catch(err) { customAlert(err.message); }\n    });\n  };"
        )
        
    # 6. EmployeesTab.jsx confirm
    elif 'EmployeesTab.jsx' in filepath:
        content = content.replace(
            "if (window.confirm(`هل أنت متأكد من مسح ملف الموظف (${emp.name}) من طاقم العمل؟`)) {",
            "customConfirm(`هل أنت متأكد من مسح ملف الموظف (${emp.name}) من طاقم العمل؟`, () => {"
        )
        content = content.replace(
            "setEmployees(prev => prev.filter(e => e.id !== emp.id));\n                   }",
            "setEmployees(prev => prev.filter(e => e.id !== emp.id));\n                   });"
        )

    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated {filepath}")

for root, dirs, files in os.walk('src'):
    for file in files:
        if file.endswith('.js') or file.endswith('.jsx'):
            if file != 'modalStore.js':
                process_file(os.path.join(root, file))
