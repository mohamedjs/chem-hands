// Curated chemistry. Nothing outside these tables can be built, so the app never shows a compound that does not exist.
export const ATOMS = {
  H:  { name: 'هيدروجين', valence: 1, color: '#F2F0EA', r: 0.62 },
  O:  { name: 'أكسجين',   valence: 2, color: '#E2392B', r: 0.92 },
  N:  { name: 'نيتروجين', valence: 3, color: '#3B66D6', r: 0.90 },
  C:  { name: 'كربون',    valence: 4, color: '#3A3835', r: 0.95 },
  Cl: { name: 'كلور',     valence: 1, color: '#4FB548', r: 1.02 },
  Na: { name: 'صوديوم', color: '#A66BD4', r: 1.0 },  K:  { name: 'بوتاسيوم', color: '#8A47C2', r: 1.12 },
  Mg: { name: 'ماغنسيوم', color: '#7FBF5B', r: 0.92 }, Ca: { name: 'كالسيوم', color: '#6FA84A', r: 1.06 },
  Al: { name: 'ألومنيوم', color: '#B9A9A5', r: 0.84 }, Zn: { name: 'خارصين', color: '#8287B8', r: 0.92 },
  Cu: { name: 'نحاس', color: '#C77A3C', r: 0.92 },   Ag: { name: 'فضة', color: '#C6CBD1', r: 1.04 },
  Hg: { name: 'زئبق', color: '#AEB4C4', r: 1.04 },   S:  { name: 'كبريت', color: '#EFCB2E', r: 1.0 },
};
export const ATOM_TRAY = ['H', 'O', 'N', 'C', 'Cl'];

// Molecules: atoms[], bonds [i, j, order], pos = 3D shape (bond length about 1.9 units), extra = lone detail for the card.
const D = Math.PI / 180, L = 1.9, pol = (deg, l = L) => [Math.cos(deg * D) * l, Math.sin(deg * D) * l, 0];
export const MOLECULES = [
  { id: 'H2',  formula: 'H2',  name: 'غاز الهيدروجين', atoms: ['H', 'H'], bonds: [[0, 1, 1]], pos: [[-.95, 0, 0], [.95, 0, 0]] },
  { id: 'O2',  formula: 'O2',  name: 'غاز الأكسجين', atoms: ['O', 'O'], bonds: [[0, 1, 2]], pos: [[-.95, 0, 0], [.95, 0, 0]] },
  { id: 'N2',  formula: 'N2',  name: 'غاز النيتروجين', atoms: ['N', 'N'], bonds: [[0, 1, 3]], pos: [[-.95, 0, 0], [.95, 0, 0]] },
  { id: 'Cl2', formula: 'Cl2', name: 'غاز الكلور', atoms: ['Cl', 'Cl'], bonds: [[0, 1, 1]], pos: [[-1.05, 0, 0], [1.05, 0, 0]] },
  { id: 'HCl', formula: 'HCl', name: 'كلوريد الهيدروجين', atoms: ['H', 'Cl'], bonds: [[0, 1, 1]], pos: [[-1, 0, 0], [.9, 0, 0]] },
  { id: 'H2O', formula: 'H2O', name: 'الماء', atoms: ['O', 'H', 'H'], bonds: [[0, 1, 1], [0, 2, 1]], pos: [[0, 0, 0], pol(-90 - 52.25), pol(-90 + 52.25)], fact: 'الزاوية بين الرابطتين \u2066104.5°\u2069' },
  { id: 'NH3', formula: 'NH3', name: 'النشادر (الأمونيا)', atoms: ['N', 'H', 'H', 'H'], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]],
    pos: [[0, 0, 0], ...[90, 210, 330].map(a => [Math.cos(a * D) * 1.7636, -.7069, Math.sin(a * D) * 1.7636])], fact: 'شكلها هرم ثلاثي' },
  { id: 'CH4', formula: 'CH4', name: 'غاز الميثان', atoms: ['C', 'H', 'H', 'H', 'H'], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]],
    pos: [[0, 0, 0], [0, L, 0], ...[90, 210, 330].map(a => [Math.cos(a * D) * 1.791, -.633, Math.sin(a * D) * 1.791])], fact: 'أهم مكونات الغاز الطبيعي' },
  { id: 'CO2', formula: 'CO2', name: 'ثاني أكسيد الكربون', atoms: ['C', 'O', 'O'], bonds: [[0, 1, 2], [0, 2, 2]], pos: [[0, 0, 0], [-L, 0, 0], [L, 0, 0]], fact: 'جزيء خطي، والرابطتين ثنائيتين' },
];
// How a molecule is really formed from the elements as they exist in nature (diatomic gases).
export const FORMATION = {
  H2: 'H + H -> H2', O2: 'O + O -> O2', N2: 'N + N -> N2', Cl2: 'Cl + Cl -> Cl2',
  HCl: 'H2 + Cl2 -> 2 HCl', H2O: '2 H2 + O2 -> 2 H2O', NH3: 'N2 + 3 H2 -> 2 NH3', CH4: 'C + 2 H2 -> CH4', CO2: 'C + O2 -> CO2',
};

// Ions: formula without the charge; z = charge.
export const IONS = {
  Na:  { formula: 'Na', z: 1, name: 'أيون الصوديوم' },   K:   { formula: 'K', z: 1, name: 'أيون البوتاسيوم' },
  Ag:  { formula: 'Ag', z: 1, name: 'أيون الفضة' },      NH4: { formula: 'NH4', z: 1, name: 'مجموعة الأمونيوم' },
  Mg:  { formula: 'Mg', z: 2, name: 'أيون الماغنسيوم' }, Ca:  { formula: 'Ca', z: 2, name: 'أيون الكالسيوم' },
  Cu:  { formula: 'Cu', z: 2, name: 'أيون النحاس' },     Al:  { formula: 'Al', z: 3, name: 'أيون الألومنيوم' },
  Cl:  { formula: 'Cl', z: -1, name: 'أيون الكلوريد' },  OH:  { formula: 'OH', z: -1, name: 'مجموعة الهيدروكسيد' },
  NO3: { formula: 'NO3', z: -1, name: 'مجموعة النترات' }, O:  { formula: 'O', z: -2, name: 'أيون الأكسيد' },
  SO4: { formula: 'SO4', z: -2, name: 'مجموعة الكبريتات' }, CO3: { formula: 'CO3', z: -2, name: 'مجموعة الكربونات' },
};
export const CATION_TRAY = ['Na', 'K', 'Ag', 'NH4', 'Mg', 'Ca', 'Cu', 'Al'];
export const ANION_TRAY = ['Cl', 'OH', 'NO3', 'O', 'SO4', 'CO3'];
const ion = (cation, a, anion, b, formula, name, fact) => ({ id: formula, cation, a, anion, b, formula, name, fact });
export const IONIC = [
  ion('Na', 1, 'Cl', 1, 'NaCl', 'كلوريد الصوديوم', 'ملح الطعام'), ion('K', 1, 'Cl', 1, 'KCl', 'كلوريد البوتاسيوم'),
  ion('Ag', 1, 'Cl', 1, 'AgCl', 'كلوريد الفضة', 'راسب أبيض'), ion('NH4', 1, 'Cl', 1, 'NH4Cl', 'كلوريد الأمونيوم'),
  ion('Mg', 1, 'Cl', 2, 'MgCl2', 'كلوريد الماغنسيوم'), ion('Ca', 1, 'Cl', 2, 'CaCl2', 'كلوريد الكالسيوم'), ion('Cu', 1, 'Cl', 2, 'CuCl2', 'كلوريد النحاس'),
  ion('Na', 1, 'OH', 1, 'NaOH', 'هيدروكسيد الصوديوم', 'الصودا الكاوية'), ion('K', 1, 'OH', 1, 'KOH', 'هيدروكسيد البوتاسيوم'),
  ion('Mg', 1, 'OH', 2, 'Mg(OH)2', 'هيدروكسيد الماغنسيوم'), ion('Ca', 1, 'OH', 2, 'Ca(OH)2', 'هيدروكسيد الكالسيوم', 'الجير المطفأ'), ion('Cu', 1, 'OH', 2, 'Cu(OH)2', 'هيدروكسيد النحاس', 'لونه أزرق'),
  ion('Na', 2, 'O', 1, 'Na2O', 'أكسيد الصوديوم'), ion('Mg', 1, 'O', 1, 'MgO', 'أكسيد الماغنسيوم'), ion('Ca', 1, 'O', 1, 'CaO', 'أكسيد الكالسيوم', 'الجير الحي'), ion('Cu', 1, 'O', 1, 'CuO', 'أكسيد النحاس', 'لونه أسود'),
  ion('Al', 2, 'O', 3, 'Al2O3', 'أكسيد الألومنيوم'),
  ion('Na', 1, 'NO3', 1, 'NaNO3', 'نترات الصوديوم'), ion('Ag', 1, 'NO3', 1, 'AgNO3', 'نترات الفضة'),
  ion('Na', 2, 'SO4', 1, 'Na2SO4', 'كبريتات الصوديوم'), ion('Mg', 1, 'SO4', 1, 'MgSO4', 'كبريتات الماغنسيوم'), ion('Cu', 1, 'SO4', 1, 'CuSO4', 'كبريتات النحاس', 'محلولها أزرق'),
  ion('Na', 2, 'CO3', 1, 'Na2CO3', 'كربونات الصوديوم'), ion('Ca', 1, 'CO3', 1, 'CaCO3', 'كربونات الكالسيوم', 'الحجر الجيري'), ion('Cu', 1, 'CO3', 1, 'CuCO3', 'كربونات النحاس', 'لونها أخضر'),
];
// Substances that only appear in the reactions tab. swatch = colour of the bulk substance.
export const EXTRA = {
  Na: { name: 'صوديوم', metal: true, swatch: '#C9CCD2' }, Mg: { name: 'ماغنسيوم', metal: true, swatch: '#C9CCD2' }, Zn: { name: 'خارصين', metal: true, swatch: '#AEB3BC' },
  Cu: { name: 'نحاس', metal: true, swatch: '#B5592B' }, Hg: { name: 'زئبق', metal: true, swatch: '#C3C7D0' },
  HgO: { name: 'أكسيد الزئبق', cation: 'Hg', anion: 'O', swatch: '#C8412B' }, ZnCl2: { name: 'كلوريد الخارصين', cation: 'Zn', anion: 'Cl', swatch: '#F4F2EC' },
};
export const SWATCH = { CuCO3: '#4E9A6B', CuO: '#2A2725', 'Cu(OH)2': '#4A93D6', CuSO4: '#2F7FD0', MgSO4: '#EDF3F5', MgO: '#F7F5F0', AgCl: '#F7F7F5' };

// trigger: 'heat' = drag the flame to the reactant (or pull it apart); 'mix' = bring the reactants together.
export const REACTIONS = [
  { id: 'cuco3', type: 'انحلال حراري', trigger: 'heat', eq: 'CuCO3 -> CuO + CO2', see: 'الأخضر بيبقى أسود، ويطلع غاز ثاني أكسيد الكربون' },
  { id: 'cuoh2', type: 'انحلال حراري', trigger: 'heat', eq: 'Cu(OH)2 -> CuO + H2O', see: 'الأزرق بيبقى أسود، ويطلع بخار ماء' },
  { id: 'hgo', type: 'انحلال حراري', trigger: 'heat', eq: '2 HgO -> 2 Hg + O2', see: 'الأحمر بيبقى زئبق فضي، ويطلع أكسجين', safety: 'الزئبق سام. التجربة دي هنا بس، مش في البيت.' },
  { id: 'mgo', type: 'احتراق', trigger: 'mix', eq: '2 Mg + O2 -> 2 MgO', see: 'ضوء أبيض قوي، ويتكوّن مسحوق أبيض' },
  { id: 'h2o', type: 'احتراق', trigger: 'mix', eq: '2 H2 + O2 -> 2 H2O', see: 'فرقعة، ويتكوّن بخار ماء' },
  { id: 'ch4', type: 'احتراق', trigger: 'mix', eq: 'CH4 + 2 O2 -> CO2 + 2 H2O', see: 'لهب أزرق وحرارة. ده الغاز الطبيعي اللي في البيوت' },
  { id: 'nah2o', type: 'إحلال بسيط', trigger: 'mix', eq: '2 Na + 2 H2O -> 2 NaOH + H2', displace: ['Na', 'H'], see: 'تفاعل شديد، ويطلع غاز الهيدروجين' },
  { id: 'znhcl', type: 'إحلال بسيط', trigger: 'mix', eq: 'Zn + 2 HCl -> ZnCl2 + H2', displace: ['Zn', 'H'], see: 'فقاعات هيدروجين' },
  { id: 'mgcuso4', type: 'إحلال بسيط', trigger: 'mix', eq: 'Mg + CuSO4 -> MgSO4 + Cu', displace: ['Mg', 'Cu'], see: 'اللون الأزرق بيختفي، ويترسب نحاس أحمر' },
  { id: 'cuhcl', type: 'إحلال بسيط', trigger: 'mix', none: true, left: ['Cu', 'HCl'], displace: ['Cu', 'H'], see: 'النحاس بعد الهيدروجين في متسلسلة النشاط' },
  { id: 'naohhcl', type: 'إحلال مزدوج (تعادل)', trigger: 'mix', eq: 'NaOH + HCl -> NaCl + H2O', see: 'حمض + قلوي = ملح + ماء' },
  { id: 'agno3', type: 'إحلال مزدوج (ترسيب)', trigger: 'mix', eq: 'AgNO3 + NaCl -> AgCl + NaNO3', precipitate: 'AgCl', see: 'راسب أبيض من كلوريد الفضة' },
];
export const ACTIVITY = ['K', 'Na', 'Ca', 'Mg', 'Al', 'Zn', 'H', 'Cu', 'Hg', 'Ag'];
