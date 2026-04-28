/**
 * Shared utility: builds a human-readable display name for inventory items
 * based on their category and attributes_data.
 * Used in Inventory page and Calculator BOM dropdown to keep names consistent.
 */
export function buildDisplayName(item, categories) {
  const a = item.attributes_data || {};
  const catObj = categories.find(c => c.id === item.category_id);
  const catName = catObj?.name || '';

  switch (catName) {
    case 'Cell': {
      const chem = (a.chemistry || '').replace('li_ion', 'Li-ion').replace('lifepo4', 'LiFePO4').replace('lto', 'LTO').replace('lipo', 'LiPo');
      const cap = a.capacity_mah ? (a.capacity_mah >= 10000 ? `${(a.capacity_mah / 1000).toFixed(0)}Ah` : `${a.capacity_mah}mAh`) : '';
      const c_rate = a.max_continuous_discharge_c ? `${a.max_continuous_discharge_c}C` : '';
      const parts = [item.name, chem, cap, c_rate].filter(Boolean);
      return parts.length > 1 ? parts.join(' — ') : (item.name || 'Cell');
    }
    case 'BMS': {
      const chem = (a.chemistry || '').replace('li_ion', 'Li-ion').replace('lifepo4', 'LiFePO4').replace('lto', 'LTO');
      const s = a.series_s ? `${a.series_s}S` : '';
      const amps = a.continuous_current_a ? `${a.continuous_current_a}A` : '';
      const bt = a.has_bluetooth ? 'BT' : '';
      const brand = a.brand || '';
      const model = a.model ? `(${a.model})` : '';
      return ['BMS', s, amps, chem, bt, brand, model].filter(Boolean).join(' ');
    }
    case 'Nickel Strip': {
      const mat = (a.material || '').replace('pure_nickel', 'Pure Nickel').replace('nickel_plated_steel', 'Plated Nickel');
      const dims = (a.thickness_mm && a.width_mm) ? `${a.thickness_mm}mm/${a.width_mm}mm` : '';
      return [mat, 'Strip', dims].filter(Boolean).join(' ');
    }
    case 'Cell Bracket': {
      const size = a.cell_size || '';
      const cells = a.cells_per_bracket ? `${a.cells_per_bracket}P` : '';
      const mat = (a.material || '').replace('plastic', 'Plastic').replace('cardboard', 'Cardboard');
      return [size, 'Holder Bracket', cells, mat].filter(Boolean).join(' ');
    }
    case 'Insulator Rings': {
      const size = a.cell_size || '';
      const mat = (a.material || '').toUpperCase();
      const pos = (a.position || '').replace('positive_cap', 'Cap').replace('full_wrap', 'Wrap');
      return [size, 'Insulation Ring', mat, pos].filter(Boolean).join(' ');
    }
    case 'Insulator Paper': {
      const mat = (a.material || '').replace('fish_paper', 'Fish Paper').replace('kapton', 'Kapton').replace('nomex', 'Nomex');
      const w = a.width_mm ? `${a.width_mm}mm` : '';
      const t = a.thickness_mm ? `${a.thickness_mm}mm` : '';
      return [mat, w, t ? `(${t})` : ''].filter(Boolean).join(' ');
    }
    case 'PVC Heat Shrink': {
      const d = a.diameter_mm ? `Ø${a.diameter_mm}mm` : '';
      const ratio = a.shrink_ratio || '';
      const color = a.color || '';
      return ['PVC Shrink', d, ratio, color].filter(Boolean).join(' ');
    }
    case 'Power Cable': {
      const awg = a.gauge_awg ? `${a.gauge_awg}AWG` : '';
      const mm = a.cross_section_mm2 ? `${a.cross_section_mm2}mm²` : '';
      const ins = (a.insulation || '').replace('silicone', 'Silicone').replace('pvc', 'PVC');
      const color = (a.color || '').replace('red', 'Red').replace('black', 'Black').replace('yellow', 'Yellow');
      return [ins, 'Cable', awg, mm, color].filter(Boolean).join(' ');
    }
    case 'Connector': {
      const type = a.connector_type || '';
      const amps = a.rated_current_a ? `${a.rated_current_a}A` : '';
      const usage = (a.usage || '').replace('discharge', 'Discharge').replace('charge', 'Charge').replace('both', 'Discharge/Charge');
      return [type, amps, usage].filter(Boolean).join(' ');
    }
    default:
      return item.name;
  }
}
