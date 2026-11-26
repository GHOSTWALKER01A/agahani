/**
 * Seed: creates the first admin and (optionally) a realistic demo network.
 *   pnpm db:seed
 * Demo phone numbers use the 90000xxxxx range and are not real. Keep NOTIFY_FARMERS_SMS=false with demo data.
 * Demo FPO names, prices and registration numbers are illustrative only.
 */
import { PrismaClient, Prisma, type Season, type StockMovementType } from '@prisma/client';
import { createCipheriv, randomBytes } from 'node:crypto';
import {
  DEFAULT_EXPANSION_WEIGHTS,
  DEFAULT_LOCAL_LAND_UNITS,
  DEFAULT_LOYALTY_WEIGHTS,
  DEFAULT_QUALITY_PENALTIES,
  haversineKm,
  landholdingClassFromAcres,
  REQUEST_SLA_HOURS,
  STOCK_DIRECTION,
} from '@agahani/shared';

const prisma = new PrismaClient();

// ---------- helpers ----------
let seed = 20261124;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const between = (a: number, b: number, dp = 2) => Math.round((a + rand() * (b - a)) * 10 ** dp) / 10 ** dp;
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);
const pad = (n: number, w: number) => String(n).padStart(w, '0');

async function nextCode(key: string) {
  const row = await prisma.counter.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
  return row.value;
}
const yymm = (d: Date) => `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1, 2)}`;

function encrypt(plain: string) {
  const keyB64 = process.env.FIELD_ENCRYPTION_KEY;
  if (!keyB64) return null;
  const key = Buffer.from(keyB64, 'base64');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}

// ---------- admin ----------
async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@agahani.in').toLowerCase();
  const phone = process.env.SEED_ADMIN_PHONE || null;
  const admin = await prisma.user.upsert({
    where: { email },
    create: { email, phone, name: process.env.SEED_ADMIN_NAME ?? 'Agahani Admin', role: 'SUPER_ADMIN' },
    update: { role: 'SUPER_ADMIN', isActive: true, ...(phone && { phone }) },
  });
  console.log(`✔ Super admin: ${admin.email}${admin.phone ? ` / ${admin.phone}` : ''}`);
  return admin;
}

// ---------- catalogue ----------
const PRODUCTS = [
  { name: 'Everyday rice', nameHi: 'चावल', slug: 'everyday-rice', hsnCode: '1006', sortOrder: 1, description: 'Household rice; the acquisition product.' },
  { name: 'Katarni rice', nameHi: 'कतरनी चावल', slug: 'katarni-rice', hsnCode: '1006', sortOrder: 2, description: 'Aromatic short-grain rice from Bhagalpur and Banka. GI claims need Authorised User registration.' },
  { name: 'Chana dal', nameHi: 'चना दाल', slug: 'chana-dal', hsnCode: '0713', sortOrder: 3, description: 'Split desi chana.' },
  { name: 'Tur dal', nameHi: 'अरहर दाल', slug: 'tur-dal', hsnCode: '0713', sortOrder: 4, description: 'Split arhar / pigeon pea.' },
  { name: 'Besan', nameHi: 'बेसन', slug: 'besan', hsnCode: '1106', sortOrder: 5, description: 'Chana flour, milled in small batches.' },
  { name: 'Sattu', nameHi: 'सत्तू', slug: 'sattu', hsnCode: '1106', sortOrder: 6, description: 'Roasted chana flour. Margin product.' },
  { name: 'Makhana', nameHi: 'मखाना', slug: 'makhana', hsnCode: null, sortOrder: 7, description: 'Fox nut from Mithila ponds. Margin product. GI claims need Authorised User registration.' },
] as const;

type RT = {
  product: (typeof PRODUCTS)[number]['slug'];
  name: string;
  nameHi?: string;
  variety?: string;
  grade?: string;
  stage: 'RAW' | 'PROCESSED' | 'PACKED';
  unit: 'KG' | 'QUINTAL' | 'PACKET';
  packSizeKg?: number;
  required: number;
  reorder: number;
  standardCost: number;
  selling?: number;
  gi?: 'KATARNI_RICE' | 'MITHILA_MAKHANA';
  agmarknet?: string;
  shelfLifeDays?: number;
  price?: [number, number]; // ₹/qtl band for demo market prices
};

const RESOURCE_TYPES: RT[] = [
  { product: 'everyday-rice', name: 'Paddy — common (raw)', nameHi: 'धान', variety: 'MTU-7029 / Swarna', stage: 'RAW', unit: 'QUINTAL', required: 300, reorder: 120, standardCost: 2400, agmarknet: 'Paddy(Dhan)(Common)', price: [2280, 2520] },
  { product: 'everyday-rice', name: 'Everyday rice — milled', stage: 'PROCESSED', unit: 'KG', required: 8000, reorder: 3000, standardCost: 38, shelfLifeDays: 365, agmarknet: 'Rice', price: [3200, 3700] },
  { product: 'everyday-rice', name: 'Everyday rice — 5 kg pack', stage: 'PACKED', unit: 'PACKET', packSizeKg: 5, required: 1200, reorder: 400, standardCost: 215, selling: 299, shelfLifeDays: 270 },
  { product: 'katarni-rice', name: 'Katarni paddy (raw)', nameHi: 'कतरनी धान', variety: 'Katarni', stage: 'RAW', unit: 'QUINTAL', required: 80, reorder: 30, standardCost: 4200, gi: 'KATARNI_RICE', price: [3900, 4700] },
  { product: 'katarni-rice', name: 'Katarni rice — milled', variety: 'Katarni', stage: 'PROCESSED', unit: 'KG', required: 2500, reorder: 900, standardCost: 92, gi: 'KATARNI_RICE', shelfLifeDays: 365, price: [8500, 10500] },
  { product: 'katarni-rice', name: 'Katarni rice — 1 kg pack', variety: 'Katarni', stage: 'PACKED', unit: 'PACKET', packSizeKg: 1, required: 1500, reorder: 500, standardCost: 108, selling: 165, gi: 'KATARNI_RICE', shelfLifeDays: 270 },
  { product: 'chana-dal', name: 'Desi chana — whole (raw)', nameHi: 'चना', stage: 'RAW', unit: 'QUINTAL', required: 120, reorder: 45, standardCost: 5800, agmarknet: 'Bengal Gram(Gram)(Whole)', price: [5550, 6250] },
  { product: 'chana-dal', name: 'Chana dal — split', stage: 'PROCESSED', unit: 'KG', required: 4000, reorder: 1500, standardCost: 78, shelfLifeDays: 300, price: [7600, 8600] },
  { product: 'chana-dal', name: 'Chana dal — 1 kg pack', stage: 'PACKED', unit: 'PACKET', packSizeKg: 1, required: 1800, reorder: 600, standardCost: 92, selling: 125, shelfLifeDays: 240 },
  { product: 'tur-dal', name: 'Arhar — whole (raw)', nameHi: 'अरहर', stage: 'RAW', unit: 'QUINTAL', required: 60, reorder: 25, standardCost: 7400, agmarknet: 'Arhar (Tur/Red Gram)(Whole)', price: [7050, 7950] },
  { product: 'tur-dal', name: 'Tur dal — 1 kg pack', stage: 'PACKED', unit: 'PACKET', packSizeKg: 1, required: 1200, reorder: 400, standardCost: 128, selling: 175, shelfLifeDays: 240 },
  { product: 'besan', name: 'Besan — milled', stage: 'PROCESSED', unit: 'KG', required: 1500, reorder: 500, standardCost: 84, shelfLifeDays: 120 },
  { product: 'besan', name: 'Besan — 500 g pack', stage: 'PACKED', unit: 'PACKET', packSizeKg: 0.5, required: 1600, reorder: 500, standardCost: 48, selling: 69, shelfLifeDays: 90 },
  { product: 'sattu', name: 'Roasted chana for sattu', stage: 'PROCESSED', unit: 'KG', required: 1200, reorder: 400, standardCost: 96, shelfLifeDays: 150 },
  { product: 'sattu', name: 'Sattu — 500 g pack', stage: 'PACKED', unit: 'PACKET', packSizeKg: 0.5, required: 2000, reorder: 700, standardCost: 55, selling: 95, shelfLifeDays: 120 },
  { product: 'makhana', name: 'Makhana phool (raw)', nameHi: 'मखाना', stage: 'RAW', unit: 'KG', required: 600, reorder: 200, standardCost: 1050, gi: 'MITHILA_MAKHANA', price: [92000, 128000] },
  { product: 'makhana', name: 'Makhana — 5 suta graded', grade: '5 suta', stage: 'PROCESSED', unit: 'KG', required: 400, reorder: 150, standardCost: 1320, gi: 'MITHILA_MAKHANA', shelfLifeDays: 270 },
  { product: 'makhana', name: 'Makhana — 200 g pack', grade: '5 suta', stage: 'PACKED', unit: 'PACKET', packSizeKg: 0.2, required: 2500, reorder: 800, standardCost: 290, selling: 399, gi: 'MITHILA_MAKHANA', shelfLifeDays: 240 },
];

// ---------- geography ----------
const STORES = [
  { name: 'Agahani Kadma', type: 'FLAGSHIP', status: 'OPERATIONAL', addressLine: 'Kadma Market Road', locality: 'Kadma', city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', pincode: '831005', lat: 22.8057, lng: 86.1588, openedOn: daysAgo(40), area: 650, cap: 9000 },
  { name: 'Agahani Sonari', type: 'EXPERIENCE_CENTRE', status: 'UNDER_SETUP', addressLine: 'Sonari Main Road', locality: 'Sonari', city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', pincode: '831011', lat: 22.8186, lng: 86.173, area: 420, cap: 5000 },
  { name: 'Agahani Bistupur counter', type: 'SHOP_IN_SHOP', status: 'PLANNED', addressLine: 'Bistupur', locality: 'Bistupur', city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', pincode: '831001', lat: 22.7925, lng: 86.1842, area: 120, cap: 1500 },
  { name: 'Medininagar milling unit', type: 'MILLING_UNIT', status: 'UNDER_SETUP', addressLine: 'Industrial Area', locality: 'Medininagar', city: 'Daltonganj', district: 'Palamu', stateCode: 'JH', pincode: '822101', lat: 24.0328, lng: 84.0682, area: 3000, cap: 60000 },
  { name: 'Agahani Ranchi', type: 'FRANCHISE', status: 'PLANNED', addressLine: 'Main Road', locality: 'Lalpur', city: 'Ranchi', district: 'Ranchi', stateCode: 'JH', pincode: '834001', lat: 23.3441, lng: 85.3096, area: 500, cap: 6000 },
  { name: 'Bhagalpur collection warehouse', type: 'WAREHOUSE', status: 'PLANNED', addressLine: 'Sabour Road', locality: 'Sabour', city: 'Bhagalpur', district: 'Bhagalpur', stateCode: 'BR', pincode: '813210', lat: 25.2425, lng: 86.9842, area: 2500, cap: 40000 },
] as const;

const FPOS = [
  { name: 'Garhwa Kisan Producer Company Ltd', short: 'GKPCL', block: 'Garhwa', district: 'Garhwa', state: 'JH', lat: 24.1594, lng: 83.807, members: 620, women: 210, status: 'ACTIVE', commodities: ['Chana', 'Arhar', 'Paddy'], products: ['chana', 'arhar', 'paddy'], villages: ['Kandi', 'Meral', 'Ranka', 'Dandai'], lang: 'HINDI', scheme: 'CSS_10K_FPO' },
  { name: 'Palamu Agri Producer Company Ltd', short: 'PAPCL', block: 'Medininagar', district: 'Palamu', state: 'JH', lat: 24.0328, lng: 84.0682, members: 540, women: 160, status: 'SAMPLING', commodities: ['Paddy', 'Arhar', 'Chana'], products: ['paddy', 'arhar'], villages: ['Chainpur', 'Satbarwa', 'Lesliganj', 'Patan'], lang: 'HINDI', scheme: 'NABARD' },
  { name: 'Latehar Mahila Kisan Producer Company', short: 'LMKPC', block: 'Balumath', district: 'Latehar', state: 'JH', lat: 23.744, lng: 84.499, members: 380, women: 380, status: 'IN_DISCUSSION', commodities: ['Paddy', 'Arhar'], products: ['paddy'], villages: ['Balumath', 'Chandwa', 'Barwadih'], lang: 'NAGPURI', scheme: 'NGO_CSR' },
  { name: 'Bhagalpur Katarni Utpadak Producer Company', short: 'BKUPC', block: 'Jagdishpur', district: 'Bhagalpur', state: 'BR', lat: 25.2, lng: 86.93, members: 710, women: 140, status: 'MOU_SIGNED', commodities: ['Katarni paddy', 'Paddy'], products: ['katarni'], villages: ['Jagdishpur', 'Sabour', 'Sultanganj', 'Kahalgaon'], lang: 'ANGIKA', scheme: 'CSS_10K_FPO', gi: true },
  { name: 'Banka Dhan Utpadak Producer Company', short: 'BDUPC', block: 'Amarpur', district: 'Banka', state: 'BR', lat: 24.88, lng: 86.92, members: 430, women: 95, status: 'PROSPECT', commodities: ['Katarni paddy', 'Paddy'], products: ['katarni', 'paddy'], villages: ['Amarpur', 'Rajaun', 'Shambhuganj'], lang: 'ANGIKA', scheme: 'SFAC' },
  { name: 'Darbhanga Makhana Producer Company', short: 'DMPC', block: 'Benipur', district: 'Darbhanga', state: 'BR', lat: 26.152, lng: 85.897, members: 860, women: 300, status: 'ACTIVE', commodities: ['Makhana'], products: ['makhana'], villages: ['Benipur', 'Bahadurpur', 'Hayaghat'], lang: 'MAITHILI', scheme: 'CSS_10K_FPO', gi: true },
  { name: 'Madhubani Mithila Krishak Producer Company', short: 'MMKPC', block: 'Rajnagar', district: 'Madhubani', state: 'BR', lat: 26.353, lng: 86.071, members: 520, women: 240, status: 'SAMPLING', commodities: ['Makhana', 'Paddy'], products: ['makhana'], villages: ['Rajnagar', 'Jhanjharpur', 'Pandaul'], lang: 'MAITHILI', scheme: 'NABARD' },
  { name: 'Purnia Makhana Kisan Producer Company', short: 'PMKPC', block: 'Kasba', district: 'Purnia', state: 'BR', lat: 25.778, lng: 87.475, members: 470, women: 120, status: 'IN_DISCUSSION', commodities: ['Makhana'], products: ['makhana'], villages: ['Kasba', 'Banmankhi', 'Srinagar'], lang: 'MAITHILI', scheme: 'STATE_GOVT' },
  { name: 'Mokama Tal Dalhan Producer Company', short: 'MTDPC', block: 'Mokama', district: 'Patna', state: 'BR', lat: 25.39, lng: 85.92, members: 390, women: 70, status: 'SAMPLING', commodities: ['Chana', 'Masoor'], products: ['chana'], villages: ['Mokama', 'Ghoswari', 'Pandarak'], lang: 'MAGAHI', scheme: 'CSS_10K_FPO' },
  { name: 'Kanker Krishi Producer Company', short: 'KKPC', block: 'Charama', district: 'Kanker', state: 'CG', lat: 20.27, lng: 81.49, members: 310, women: 110, status: 'PROSPECT', commodities: ['Paddy', 'Arhar'], products: ['paddy', 'arhar'], villages: ['Charama', 'Narharpur'], lang: 'CHHATTISGARHI', scheme: 'STATE_GOVT' },
] as const;

const MALE = ['Ramesh', 'Suresh', 'Mahesh', 'Rajendra', 'Shivnath', 'Birsa', 'Somra', 'Lakhan', 'Mukesh', 'Arvind', 'Dinesh', 'Ganesh', 'Jitendra', 'Manoj', 'Pradeep', 'Ranjit', 'Sanjay', 'Vinod'];
const FEMALE = ['Sunita', 'Anita', 'Rekha', 'Kiran', 'Pushpa', 'Sarita', 'Manju', 'Phulmani', 'Sabita', 'Radha', 'Geeta', 'Lalita'];
const SURNAMES: Record<string, string[]> = {
  JH: ['Oraon', 'Munda', 'Mahto', 'Yadav', 'Singh', 'Prasad', 'Tirkey', 'Minz', 'Ram'],
  BR: ['Mandal', 'Sahni', 'Yadav', 'Jha', 'Mishra', 'Paswan', 'Singh', 'Mukhiya', 'Thakur'],
  CG: ['Sahu', 'Netam', 'Markam', 'Patel', 'Verma'],
};

const CROPS: Record<string, { cropName: string; variety?: string; season: Season; rt?: string; yieldPerAcre: [number, number] }> = {
  paddy: { cropName: 'Paddy', variety: 'MTU-7029', season: 'KHARIF', rt: 'Paddy — common (raw)', yieldPerAcre: [14, 20] },
  katarni: { cropName: 'Katarni paddy', variety: 'Katarni', season: 'KHARIF', rt: 'Katarni paddy (raw)', yieldPerAcre: [8, 12] },
  chana: { cropName: 'Chana', variety: 'Desi', season: 'RABI', rt: 'Desi chana — whole (raw)', yieldPerAcre: [4, 7] },
  arhar: { cropName: 'Arhar', season: 'KHARIF', rt: 'Arhar — whole (raw)', yieldPerAcre: [3, 5] },
  makhana: { cropName: 'Makhana', season: 'PERENNIAL', rt: 'Makhana phool (raw)', yieldPerAcre: [5, 9] },
};

async function seedDemo(adminId: string) {
  if ((await prisma.farmer.count()) > 0) {
    console.log('• Demo data skipped: farmers already exist');
    return;
  }

  const officers = await Promise.all(
    [
      { name: 'Subhash Oraon', email: 'subhash.field@agahani.in', role: 'FIELD_OFFICER' as const },
      { name: 'Priya Jha', email: 'priya.field@agahani.in', role: 'FIELD_OFFICER' as const },
      { name: 'Audit Viewer', email: 'viewer@agahani.in', role: 'VIEWER' as const },
    ].map((u) => prisma.user.upsert({ where: { email: u.email }, create: u, update: {} })),
  );
  const team = [adminId, officers[0]!.id, officers[1]!.id];

  // Products & resource types
  const productId: Record<string, string> = {};
  for (const p of PRODUCTS) productId[p.slug] = (await prisma.product.upsert({ where: { slug: p.slug }, create: { ...p }, update: {} })).id;

  const rtByName: Record<string, { id: string; unit: string; stage: string; standardCost: number; price?: [number, number] }> = {};
  for (const t of RESOURCE_TYPES) {
    const prefix = t.product.replace(/-/g, '').slice(0, 4).toUpperCase();
    const code = `RT-${prefix}-${pad(await nextCode(`resource:${prefix}`), 3)}`;
    const created = await prisma.resourceType.create({
      data: {
        code, productId: productId[t.product]!, name: t.name, nameHi: t.nameHi, variety: t.variety, grade: t.grade, stage: t.stage, unit: t.unit,
        packSizeKg: t.packSizeKg, requiredQuantity: t.required, reorderLevel: t.reorder, standardCostInr: t.standardCost,
        sellingPriceInr: t.selling, giIndication: t.gi ?? 'NONE', agmarknetCommodity: t.agmarknet, shelfLifeDays: t.shelfLifeDays,
        qualitySpec: t.stage === 'RAW' ? 'Moisture ≤ 12%, foreign matter ≤ 1%, no live infestation' : undefined,
      },
    });
    rtByName[t.name] = { id: created.id, unit: t.unit, stage: t.stage, standardCost: t.standardCost, price: t.price };
  }
  console.log(`✔ ${PRODUCTS.length} products, ${RESOURCE_TYPES.length} resource types`);

  // Stores
  const storeIds: string[] = [];
  for (const s of STORES) {
    const code = `ST-${s.stateCode}-${pad(await nextCode(`store:${s.stateCode}`), 3)}`;
    const store = await prisma.store.create({
      data: {
        code, name: s.name, type: s.type, status: s.status, addressLine: s.addressLine, locality: s.locality, city: s.city, district: s.district,
        stateCode: s.stateCode, pincode: s.pincode, latitude: s.lat, longitude: s.lng, openedOn: 'openedOn' in s ? s.openedOn : undefined,
        areaSqft: s.area, monthlyCapacityKg: s.cap, managerName: s.status === 'OPERATIONAL' ? 'Store manager (demo)' : undefined,
      },
    });
    storeIds.push(store.id);
  }
  console.log(`✔ ${STORES.length} stores`);

  // FPOs
  const fpoRecords: { id: string; def: (typeof FPOS)[number] }[] = [];
  for (const f of FPOS) {
    const code = `AGH-FPO-${pad(await nextCode('fpo'), 4)}`;
    const signed = f.status === 'ACTIVE' || f.status === 'MOU_SIGNED';
    const rtIds = f.products.map((p) => rtByName[CROPS[p]!.rt!]!.id);
    const fpo = await prisma.fpo.create({
      data: {
        code, name: f.name, shortName: f.short, legalForm: 'PRODUCER_COMPANY', registrationDate: daysAgo(400 + Math.floor(rand() * 900)),
        promotionScheme: f.scheme, promotingInstitution: f.scheme === 'CSS_10K_FPO' ? 'Cluster-based business organisation (demo)' : undefined,
        villageOrTown: f.villages[0], block: f.block, district: f.district, stateCode: f.state, latitude: f.lat, longitude: f.lng,
        villagesCovered: 12 + Math.floor(rand() * 30), operationalDistricts: [f.district],
        chairpersonName: `${pick(f.women === f.members ? FEMALE : MALE)} ${pick(SURNAMES[f.state]!)}`, chairpersonPhone: `90000${pad(10000 + fpoRecords.length, 5)}`,
        ceoName: `${pick(MALE)} ${pick(SURNAMES[f.state]!)}`, boardSize: 10, womenDirectors: f.women === f.members ? 10 : 2 + Math.floor(rand() * 3),
        totalMembers: f.members, womenMembers: f.women, smallMarginalMembers: Math.round(f.members * 0.82),
        authorisedCapitalInr: 1_000_000, paidUpCapitalInr: Math.round(f.members * 1000), lastFyTurnoverInr: Math.round(between(15, 120, 0) * 100_000),
        primaryCommodities: [...f.commodities], resourceTypes: { connect: rtIds.map((id) => ({ id })) },
        annualSupplyCapacityQuintal: Math.round(f.members * between(1.5, 4)), hasWarehouse: f.members > 500, warehouseCapacityMt: f.members > 500 ? 250 : undefined,
        hasGradingSorting: f.products.includes('makhana' as never), hasTransport: rand() > 0.5, eNamRegistered: rand() > 0.6,
        giAuthorisedUser: 'gi' in f && f.gi, giRegistrationNo: 'gi' in f && f.gi ? `GI-AU-DEMO-${pad(fpoRecords.length + 1, 4)}` : undefined,
        partnershipStatus: f.status, mouSignedOn: signed ? daysAgo(45 + Math.floor(rand() * 40)) : undefined,
        mouValidTill: signed ? daysAgo(-320) : undefined, relationshipManagerId: pick(team), qualityRating: signed ? 4 : undefined,
        bankName: 'State Bank of India', bankIfsc: 'SBIN0001234', bankAccountEnc: encrypt(`3100${pad(fpoRecords.length, 7)}`), bankAccountLast4: pad(fpoRecords.length, 4),
        notes: 'Demo record — replace with real FPO details.',
      },
    });
    fpoRecords.push({ id: fpo.id, def: f });
  }
  console.log(`✔ ${FPOS.length} FPOs`);

  // Farmers
  const farmers: { id: string; firstName: string; stateCode: string; fpoId: string; crops: string[] }[] = [];
  let phoneSeq = 20000;
  for (const { id: fpoId, def } of fpoRecords) {
    const count = def.status === 'PROSPECT' ? 2 : def.status === 'IN_DISCUSSION' ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const female = def.women === def.members || rand() < 0.3;
      const firstName = pick(female ? FEMALE : MALE);
      const total = between(0.6, 6.5, 1);
      const village = pick(def.villages);
      const cropKeys = def.products.filter(() => rand() > 0.25);
      if (!cropKeys.length) cropKeys.push(def.products[0]!);
      const code = `AGH-FR-${pad(await nextCode('farmer'), 6)}`;
      const acct = `5020${pad(phoneSeq, 8)}`;
      const farmer = await prisma.farmer.create({
        data: {
          code, firstName, lastName: pick(SURNAMES[def.state]!), fatherOrSpouseName: `${pick(MALE)} ${pick(SURNAMES[def.state]!)}`,
          gender: female ? 'FEMALE' : 'MALE', dateOfBirth: new Date(1965 + Math.floor(rand() * 35), Math.floor(rand() * 12), 1 + Math.floor(rand() * 27)),
          phone: `90000${pad(phoneSeq++, 5)}`, whatsappAvailable: rand() > 0.4, preferredLanguage: def.lang, educationLevel: pick(['PRIMARY', 'MIDDLE', 'SECONDARY', 'HIGHER_SECONDARY'] as const),
          householdSize: 3 + Math.floor(rand() * 6), aadhaarLast4: pad(Math.floor(rand() * 10000), 4), pmKisanId: rand() > 0.3 ? `PMK-DEMO-${pad(phoneSeq, 6)}` : undefined,
          kccHolder: rand() > 0.5, bankAccountHolder: firstName, bankName: pick(['State Bank of India', 'Bank of India', 'Punjab National Bank', 'Jharkhand Rajya Gramin Bank', 'Bihar Gramin Bank']),
          bankIfsc: 'SBIN0001234', bankAccountEnc: encrypt(acct), bankAccountLast4: acct.slice(-4),
          village, gramPanchayat: village, block: def.block, district: def.district, stateCode: def.state, latitude: def.lat + between(-0.12, 0.12, 4), longitude: def.lng + between(-0.12, 0.12, 4),
          totalLandAcres: total, cultivableLandAcres: Math.round(total * 0.9 * 10) / 10, irrigatedLandAcres: Math.round(total * between(0.2, 0.8) * 10) / 10,
          landholdingClass: landholdingClassFromAcres(total), landOwnership: pick(['OWNED', 'OWNED', 'OWNED', 'LEASED_IN', 'MIXED'] as const),
          soilType: def.state === 'BR' ? 'ALLUVIAL' : pick(['RED', 'LATERITE', 'LOAMY'] as const),
          irrigationSources: def.products.includes('makhana' as never) ? ['POND_TANK'] : [pick(['TUBEWELL', 'CANAL', 'OPEN_WELL', 'RAINFED'] as const)],
          farmingPractice: rand() > 0.85 ? 'NATURAL' : 'CONVENTIONAL',
          livestockCattle: Math.floor(rand() * 4), livestockGoatSheep: Math.floor(rand() * 6), ownsSmartphone: rand() > 0.35, ownsTractor: rand() > 0.85,
          annualFarmIncomeBand: pick(['UPTO_50K', 'FROM_50K_TO_1L', 'FROM_1L_TO_2_5L'] as const), schemes: rand() > 0.3 ? ['PM_KISAN', 'SOIL_HEALTH_CARD'] : ['PM_KISAN'],
          fpoId, fpoMembershipNo: `${def.short}-${pad(100 + i, 4)}`, fpoShares: 10,
          giAuthorisedUser: 'gi' in def && def.gi && rand() > 0.5,
          giRegistrationNo: undefined,
          status: def.status === 'ACTIVE' ? 'ACTIVE' : def.status === 'PROSPECT' ? 'PROSPECT' : 'ONBOARDED',
          onboardingSource: pick(['FIELD_VISIT', 'FPO_REFERRAL', 'FPO_REFERRAL'] as const), onboardedById: pick(team),
          consentGiven: true, consentMethod: 'WRITTEN_FORM', consentAt: daysAgo(10 + Math.floor(rand() * 80)), createdAt: daysAgo(5 + Math.floor(rand() * 90)),
          crops: {
            create: cropKeys.map((k) => {
              const c = CROPS[k]!;
              const area = Math.min(total, between(0.4, total, 1));
              const yieldQ = Math.round(area * between(...c.yieldPerAcre) * 10) / 10;
              return {
                cropName: c.cropName, variety: c.variety, season: c.season, areaAcres: area, resourceTypeId: c.rt ? rtByName[c.rt]!.id : undefined,
                expectedYieldQuintal: yieldQ, lastSeasonYieldQuintal: Math.round(yieldQ * between(0.8, 1.1) * 10) / 10,
                marketableSurplusQuintal: Math.round(yieldQ * between(0.4, 0.75) * 10) / 10,
              };
            }),
          },
        },
      });
      // GI authorised users need a registration number
      if (farmer.giAuthorisedUser) await prisma.farmer.update({ where: { id: farmer.id }, data: { giRegistrationNo: `GI-AU-DEMO-F${pad(farmers.length + 1, 4)}` } });
      farmers.push({ id: farmer.id, firstName, stateCode: def.state, fpoId, crops: cropKeys });
    }
  }
  console.log(`✔ ${farmers.length} farmers`);

  // Requests
  const REQUEST_TEMPLATES = [
    { kind: 'REQUIREMENT', category: 'SEEDS', title: 'Certified Katarni seed for kharif', qty: 25, unit: 'KG', priority: 'HIGH' },
    { kind: 'REQUIREMENT', category: 'FERTILIZER', title: 'DAP for rabi chana sowing', qty: 2, unit: 'BAG', priority: 'MEDIUM' },
    { kind: 'ISSUE', category: 'PEST_DISEASE', title: 'Pod borer seen in chana field', priority: 'URGENT' },
    { kind: 'REQUIREMENT', category: 'SELL_PRODUCE', title: 'Wants to sell arhar after harvest', qty: 6, unit: 'QUINTAL', priority: 'MEDIUM' },
    { kind: 'ISSUE', category: 'PAYMENT', title: 'Payment for last chana lot not received', priority: 'HIGH' },
    { kind: 'REQUIREMENT', category: 'STORAGE', title: 'Needs hermetic bags for makhana storage', qty: 20, unit: 'BAG', priority: 'LOW' },
    { kind: 'REQUIREMENT', category: 'CREDIT', title: 'Input credit for paddy transplanting', priority: 'MEDIUM' },
    { kind: 'ISSUE', category: 'IRRIGATION', title: 'Tubewell motor burnt before irrigation', priority: 'HIGH' },
    { kind: 'REQUIREMENT', category: 'SOIL_TESTING', title: 'Soil test before next season', priority: 'LOW' },
    { kind: 'REQUIREMENT', category: 'GOVT_SCHEME', title: 'Help enrolling in PMFBY', priority: 'MEDIUM' },
    { kind: 'ISSUE', category: 'QUALITY_DISPUTE', title: 'Moisture deduction disputed on paddy lot', priority: 'MEDIUM' },
    { kind: 'REQUIREMENT', category: 'TRAINING', title: 'Makhana popping and grading training', priority: 'LOW' },
    { kind: 'REQUIREMENT', category: 'TRANSPORT', title: 'Transport for 10 qtl chana to collection point', qty: 10, unit: 'QUINTAL', priority: 'MEDIUM' },
  ] as const;
  const statuses = ['OPEN', 'OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'RESOLVED', 'RESOLVED', 'CLOSED'] as const;
  const requestIds: { id: string; farmerId: string; status: string; category: string }[] = [];
  for (let i = 0; i < 22; i++) {
    const t = REQUEST_TEMPLATES[i % REQUEST_TEMPLATES.length]!;
    const farmer = pick(farmers);
    const created = daysAgo(1 + Math.floor(rand() * 150));
    const status = pick(statuses);
    const resolved = status === 'RESOLVED' || status === 'CLOSED' ? new Date(created.getTime() + between(10, 160, 0) * 3_600_000) : null;
    const ticketNo = `REQ-${yymm(created)}-${pad(await nextCode(`request:${yymm(created)}`), 4)}`;
    const actor = pick(team);
    const r = await prisma.farmerRequest.create({
      data: {
        ticketNo, farmerId: farmer.id, fpoId: farmer.fpoId, kind: t.kind, category: t.category, title: t.title,
        description: `${t.title}. Raised by ${farmer.firstName} during a field visit; details confirmed with the FPO coordinator.`,
        priority: t.priority, status, channel: pick(['FIELD_VISIT', 'PHONE_CALL', 'WHATSAPP', 'FPO_MEETING'] as const),
        quantity: 'qty' in t ? t.qty : undefined, unit: 'unit' in t ? t.unit : undefined,
        slaDueAt: new Date(created.getTime() + REQUEST_SLA_HOURS[t.priority] * 3_600_000), resolvedAt: resolved,
        resolutionNote: resolved ? 'Resolved with the farmer; confirmed on a follow-up call.' : undefined,
        assignedToId: status === 'OPEN' ? undefined : pick(team), createdById: actor, createdAt: created,
        events: {
          create: [
            { type: 'CREATED', toStatus: 'OPEN', actorId: actor, createdAt: created, body: 'Logged during field visit' },
            ...(status !== 'OPEN' ? [{ type: 'STATUS_CHANGED' as const, fromStatus: 'OPEN' as const, toStatus: status, actorId: actor, createdAt: resolved ?? new Date(created.getTime() + 86_400_000), body: resolved ? 'Resolved with the farmer' : undefined }] : []),
          ],
        },
      },
    });
    requestIds.push({ id: r.id, farmerId: farmer.id, status, category: t.category });
  }
  console.log(`✔ ${requestIds.length} requests`);

  // Assistance
  const ASSIST = [
    { type: 'SEED_SUPPLY', nature: 'IN_KIND', title: 'Certified Katarni seed', qty: 25, unit: 'KG', amount: 3750, benefit: 1200 },
    { type: 'INPUT_CREDIT', nature: 'ECONOMIC', title: 'Input credit for rabi chana', amount: 8000, repay: true, benefit: 2500 },
    { type: 'PRICE_PREMIUM', nature: 'ECONOMIC', title: 'Premium over mandi on chana lot', amount: 2400, benefit: 2400 },
    { type: 'ASSURED_PROCUREMENT', nature: 'ECONOMIC', title: 'Assured purchase of arhar at agreed price', amount: 44400, benefit: 3600 },
    { type: 'FERTILIZER_SUPPLY', nature: 'IN_KIND', title: 'DAP and urea at cost', qty: 3, unit: 'BAG', amount: 4200, benefit: 600, repay: true },
    { type: 'TRAINING', nature: 'SERVICE', title: 'Makhana grading training', beneficiaries: 24 },
    { type: 'SOIL_TESTING', nature: 'SERVICE', title: 'Soil health testing camp', beneficiaries: 18, amount: 2700 },
    { type: 'CASH_ADVANCE', nature: 'ECONOMIC', title: 'Advance against makhana harvest', amount: 15000, repay: true, benefit: 0 },
    { type: 'SCHEME_FACILITATION', nature: 'SERVICE', title: 'PMFBY enrolment help' },
    { type: 'TRANSPORT_SUPPORT', nature: 'SERVICE', title: 'Free pickup from village to collection point', amount: 1800 },
  ] as const;
  for (let i = 0; i < 26; i++) {
    const a = ASSIST[i % ASSIST.length]!;
    const farmer = pick(farmers);
    const delivered = daysAgo(2 + Math.floor(rand() * 300));
    const linked = requestIds.find((r) => r.farmerId === farmer.id && (r.status === 'RESOLVED' || r.status === 'CLOSED'));
    const repay = 'repay' in a && a.repay;
    const amount = 'amount' in a ? Math.round(a.amount * between(0.8, 1.3)) : undefined;
    const repaid = repay && amount ? (rand() > 0.5 ? amount : Math.round(amount * between(0, 0.6))) : 0;
    const due = repay ? new Date(delivered.getTime() + 120 * 86_400_000) : undefined;
    const repaymentStatus = !repay ? 'NOT_APPLICABLE' : repaid >= (amount ?? 0) ? 'REPAID' : due && due < new Date() ? 'OVERDUE' : repaid > 0 ? 'PARTIALLY_REPAID' : 'DUE';
    const code = `AST-${yymm(delivered)}-${pad(await nextCode(`assistance:${yymm(delivered)}`), 4)}`;
    await prisma.assistanceRecord.create({
      data: {
        code, farmerId: farmer.id, requestId: linked?.id, nature: a.nature, type: a.type, title: a.title,
        quantity: 'qty' in a ? a.qty : undefined, unit: 'unit' in a ? a.unit : undefined, amountInr: amount,
        farmerBenefitInr: 'benefit' in a ? a.benefit : undefined, beneficiaryCount: 'beneficiaries' in a ? a.beneficiaries : 1,
        isRepayable: repay, repaymentDueDate: due, amountRepaidInr: repaid, repaymentStatus,
        status: rand() > 0.4 ? 'VERIFIED' : 'DELIVERED', deliveredOn: delivered, season: pick(['KHARIF', 'RABI'] as const),
        fundingSource: 'Agahani', recordedById: pick(team), createdAt: delivered,
        ...(repaid > 0 && { repayments: { create: [{ amountInr: repaid, paidOn: new Date(delivered.getTime() + 60 * 86_400_000), mode: pick(['UPI', 'PRODUCE_ADJUSTMENT'] as const) }] } }),
      },
    });
  }
  console.log('✔ 26 assistance records');

  // Stock ledger: inward raw from FPOs/farmers, milling, packing and sales — balances computed like the API does.
  const balances = new Map<string, number>();
  const moves: Prisma.StockMovementCreateManyInput[] = [];
  const move = (rtName: string, type: StockMovementType, qty: number, at: Date, extra: Partial<Prisma.StockMovementCreateManyInput> = {}) => {
    const rt = rtByName[rtName]!;
    const signed = STOCK_DIRECTION[type] * qty;
    const next = Math.round(((balances.get(rt.id) ?? 0) + signed) * 1000) / 1000;
    if (next < 0) return;
    balances.set(rt.id, next);
    moves.push({ resourceTypeId: rt.id, type, quantity: qty, signedQuantity: signed, balanceAfter: next, occurredAt: at, recordedById: pick(team), ...extra });
  };
  const fpoBy = (short: string) => fpoRecords.find((f) => f.def.short === short)!.id;
  const kadma = storeIds[0]!;
  const mill = storeIds[3]!;
  for (let w = 10; w >= 1; w--) {
    const at = daysAgo(w * 7);
    const batch = `B${yymm(at)}-${pad(w, 2)}`;
    move('Paddy — common (raw)', 'INWARD_FPO', between(30, 60, 0), at, { sourceFpoId: fpoBy('PAPCL'), unitCostInr: between(2300, 2450, 0), storeId: mill, batchCode: batch, harvestSeason: 'KHARIF' });
    move('Desi chana — whole (raw)', 'INWARD_FPO', between(10, 22, 0), at, { sourceFpoId: fpoBy('GKPCL'), unitCostInr: between(5600, 6000, 0), storeId: mill, batchCode: batch, harvestSeason: 'RABI' });
    move('Katarni paddy (raw)', 'INWARD_FPO', between(6, 14, 0), at, { sourceFpoId: fpoBy('BKUPC'), unitCostInr: between(4000, 4400, 0), batchCode: batch, harvestSeason: 'KHARIF' });
    move('Makhana phool (raw)', 'INWARD_FPO', between(60, 120, 0), at, { sourceFpoId: fpoBy('DMPC'), unitCostInr: between(980, 1120, 0), batchCode: batch });
    if (w % 2 === 0) move('Arhar — whole (raw)', 'INWARD_FARMER', between(4, 9, 0), at, { sourceFarmerId: farmers[0]!.id, unitCostInr: between(7100, 7600, 0), batchCode: batch });
    const millAt = new Date(at.getTime() + 2 * 86_400_000);
    move('Paddy — common (raw)', 'PROCESSING_CONSUMED', between(20, 40, 0), millAt, { storeId: mill, batchCode: batch });
    move('Everyday rice — milled', 'PROCESSING_OUTPUT', between(1300, 2600, 0), millAt, { storeId: mill, batchCode: batch, millingDate: millAt });
    move('Desi chana — whole (raw)', 'PROCESSING_CONSUMED', between(6, 14, 0), millAt, { storeId: mill, batchCode: batch });
    move('Chana dal — split', 'PROCESSING_OUTPUT', between(450, 1000, 0), millAt, { storeId: mill, batchCode: batch, millingDate: millAt });
    move('Besan — milled', 'PROCESSING_OUTPUT', between(120, 300, 0), millAt, { storeId: mill, batchCode: batch, millingDate: millAt });
    move('Roasted chana for sattu', 'PROCESSING_OUTPUT', between(100, 260, 0), millAt, { storeId: mill, batchCode: batch, millingDate: millAt });
    move('Makhana phool (raw)', 'PROCESSING_CONSUMED', between(40, 90, 0), millAt, { batchCode: batch });
    move('Makhana — 5 suta graded', 'PROCESSING_OUTPUT', between(20, 50, 0), millAt, { batchCode: batch, millingDate: millAt });
    const packAt = new Date(at.getTime() + 3 * 86_400_000);
    move('Everyday rice — 5 kg pack', 'PROCESSING_OUTPUT', between(80, 220, 0), packAt, { storeId: kadma, batchCode: batch, millingDate: millAt });
    move('Chana dal — 1 kg pack', 'PROCESSING_OUTPUT', between(100, 260, 0), packAt, { storeId: kadma, batchCode: batch, millingDate: millAt });
    move('Sattu — 500 g pack', 'PROCESSING_OUTPUT', between(120, 300, 0), packAt, { storeId: kadma, batchCode: batch, millingDate: millAt });
    move('Makhana — 200 g pack', 'PROCESSING_OUTPUT', between(60, 160, 0), packAt, { storeId: kadma, batchCode: batch, millingDate: millAt });
    const saleAt = new Date(at.getTime() + 5 * 86_400_000);
    move('Everyday rice — 5 kg pack', 'SALE', between(60, 180, 0), saleAt, { storeId: kadma, reference: `POS-${batch}` });
    move('Chana dal — 1 kg pack', 'SALE', between(80, 220, 0), saleAt, { storeId: kadma, reference: `POS-${batch}` });
    move('Sattu — 500 g pack', 'SALE', between(90, 260, 0), saleAt, { storeId: kadma, reference: `POS-${batch}` });
    move('Makhana — 200 g pack', 'SALE', between(40, 140, 0), saleAt, { storeId: kadma, reference: `POS-${batch}` });
  }
  await prisma.stockMovement.createMany({ data: moves });
  for (const [id, bal] of balances) {
    const avg = await prisma.stockMovement.aggregate({ where: { resourceTypeId: id, unitCostInr: { not: null } }, _avg: { unitCostInr: true } });
    await prisma.resourceType.update({ where: { id }, data: { currentStock: bal, avgCostInr: avg._avg.unitCostInr ?? undefined } });
  }
  console.log(`✔ ${moves.length} stock movements`);

  // Market prices: 45 days of mandi observations for types that have a demo price band
  const MARKETS: Record<string, [string, string, string][]> = {
    JH: [['Garhwa', 'Garhwa', 'JH'], ['Daltonganj', 'Palamu', 'JH'], ['Ranchi (Pandra)', 'Ranchi', 'JH']],
    BR: [['Bhagalpur', 'Bhagalpur', 'BR'], ['Darbhanga', 'Darbhanga', 'BR'], ['Patna (Bazar Samiti)', 'Patna', 'BR']],
  };
  const prices: Prisma.MarketPriceCreateManyInput[] = [];
  for (const [name, rt] of Object.entries(rtByName)) {
    if (!rt.price) continue;
    const markets = name.startsWith('Katarni') || name.startsWith('Makhana') ? MARKETS.BR! : [...MARKETS.JH!, MARKETS.BR![2]!];
    let level = between(rt.price[0], rt.price[1], 0);
    for (let d = 45; d >= 0; d -= 3) {
      level = Math.min(rt.price[1], Math.max(rt.price[0], level + between(-0.025, 0.03, 4) * level));
      const [market, district, stateCode] = pick(markets);
      const modal = Math.round(level);
      prices.push({
        resourceTypeId: rt.id, market, district, stateCode, modalPriceInr: modal, minPriceInr: Math.round(modal * 0.95), maxPriceInr: Math.round(modal * 1.05),
        priceDate: new Date(daysAgo(d).toISOString().slice(0, 10)), source: pick(['MANDI_VISIT', 'FPO_QUOTE', 'TRADER_QUOTE'] as const), recordedById: pick(team),
      });
    }
  }
  await prisma.marketPrice.createMany({ data: prices, skipDuplicates: true });
  console.log(`✔ ${prices.length} market prices`);

  await prisma.activityLog.createMany({
    data: [
      { actorId: adminId, entity: 'STORE', entityId: storeIds[0]!, action: 'STATUS_CHANGED', summary: 'Agahani Kadma is now operational', createdAt: daysAgo(40) },
      { actorId: team[1], entity: 'FPO', entityId: fpoRecords[3]!.id, action: 'STATUS_CHANGED', summary: 'Bhagalpur Katarni Utpadak Producer Company moved to MoU signed', createdAt: daysAgo(30) },
      { actorId: team[2], entity: 'FPO', entityId: fpoRecords[6]!.id, action: 'STATUS_CHANGED', summary: 'Madhubani Mithila Krishak Producer Company moved to sampling', createdAt: daysAgo(12) },
    ],
  });

  // Delivery zones (Section 4)
  const zones = [
    { pincode: '831005', locality: 'Kadma', localities: ['Kadma Market', 'Uliyan', 'Shastri Nagar', 'BH Area'], city: 'Jamshedpur', state: 'Jharkhand', status: 'LIVE' as const, deliveryDays: ['Tuesday', 'Friday'], orderCutoff: '8:00 pm the day before', minimumOrderInr: 250, deliveryFeeInr: 0 },
    { pincode: '831011', locality: 'Sonari', localities: ['Sonari Main Road', 'Adarsh Nagar', 'Khuntadih', 'Rivers Meet'], city: 'Jamshedpur', state: 'Jharkhand', status: 'LIVE' as const, deliveryDays: ['Tuesday', 'Friday'], orderCutoff: '8:00 pm the day before', minimumOrderInr: 250, deliveryFeeInr: 0 },
    { pincode: '831001', locality: 'Bistupur', localities: ['Bistupur Market', 'Northern Town', 'Contractors Area', 'Circuit House Area'], city: 'Jamshedpur', state: 'Jharkhand', status: 'COMING_SOON' as const, deliveryDays: ['Wednesday', 'Saturday'], orderCutoff: '8:00 pm the day before', minimumOrderInr: 300, deliveryFeeInr: 20 },
  ];
  for (const z of zones) {
    await prisma.deliveryZone.upsert({ where: { pincode: z.pincode }, create: z, update: z });
  }

  // Lab reports (Section 6) — including one held-back batch so passed ones are credible
  const labReports = [
    {
      batchCode: 'B2611-03', productSlug: 'sattu', packSizeLabel: '500 g', millingDate: daysAgo(4),
      sourcingDistrict: 'Garhwa', sourcingFpo: 'Garhwa Kisan Producer Company Ltd',
      labName: 'Eastern Food Testing Laboratory (NABL)', nablCertNo: 'TC-9412',
      nablScopeUrl: 'https://nabl-india.org', reportNumber: 'EFTL/2026/11/0842',
      sampleDrawnOn: daysAgo(3), reportIssuedOn: daysAgo(2),
      results: [
        { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 1011:2002', result: '7.4%', fssaiLimit: 'Max 10.0%', passed: true },
        { parameter: 'Total ash (dry basis)', parameterHi: 'कुल भस्म', method: 'IS 1011:2002', result: '2.6%', fssaiLimit: 'Max 5.0%', passed: true },
        { parameter: 'Acid-insoluble ash', parameterHi: 'अम्ल-अघुलनशील भस्म', method: 'IS 1011:2002', result: '0.09%', fssaiLimit: 'Max 0.3%', passed: true },
        { parameter: 'Coliform / E. coli', parameterHi: 'जीवाणु जांच', method: 'IS 5401-1', result: 'Absent / g', fssaiLimit: 'Absent / g', passed: true },
      ],
      summaryEn: 'Tested for moisture, ash, acid-insoluble ash, and microbiological safety; all four parameters are within FSSAI limits.',
      summaryHi: 'नमी, भस्म, अम्ल-अघुलनशील भस्म और सूक्ष्मजीव सुरक्षा की जांच की गई; सभी चार मानक FSSAI सीमा के भीतर हैं।',
      status: 'PUBLISHED' as const,
      harvestSeasonLabel: 'Rabi 2026', collectedOn: daysAgo(14), checkedOn: daysAgo(12), packedOn: daysAgo(4), firstSoldOn: daysAgo(2),
    },
    {
      batchCode: 'B2611-02', productSlug: 'chana-dal', packSizeLabel: '1 kg', millingDate: daysAgo(5),
      sourcingDistrict: 'Garhwa', sourcingFpo: 'Garhwa Kisan Producer Company Ltd',
      labName: 'Eastern Food Testing Laboratory (NABL)', nablCertNo: 'TC-9412',
      nablScopeUrl: 'https://nabl-india.org', reportNumber: 'EFTL/2026/11/0819',
      sampleDrawnOn: daysAgo(4), reportIssuedOn: daysAgo(3),
      results: [
        { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '10.6%', fssaiLimit: 'Max 14.0%', passed: true },
        { parameter: 'Foreign matter', parameterHi: 'बाहरी कण', method: 'IS 4333 (Pt 1)', result: '0.12%', fssaiLimit: 'Max 1.0%', passed: true },
        { parameter: 'Khesari dal adulteration', parameterHi: 'खेसारी दाल मिलावट', method: 'AOAC / Visual', result: 'Absent', fssaiLimit: 'Absent', passed: true },
        { parameter: 'Added synthetic colour', parameterHi: 'कृत्रिम रंग', method: 'FSSAI Manual', result: 'Absent', fssaiLimit: 'Absent', passed: true },
        { parameter: 'Aflatoxin (B1+B2+G1+G2)', parameterHi: 'एफ्लाटॉक्सिन', method: 'LC-MS/MS', result: '2.1 µg/kg', fssaiLimit: 'Max 15 µg/kg', passed: true },
      ],
      summaryEn: 'Tested for moisture, foreign matter, khesari dal, synthetic colour, and aflatoxin; all five parameters meet FSSAI limits.',
      summaryHi: 'नमी, बाहरी कण, खेसारी मिलावट, कृत्रिम रंग और एफ्लाटॉक्सिन की जांच की गई; सभी मानक FSSAI सीमा में पाए गए।',
      status: 'PUBLISHED' as const,
      harvestSeasonLabel: 'Rabi 2026', collectedOn: daysAgo(15), checkedOn: daysAgo(13), packedOn: daysAgo(5), firstSoldOn: daysAgo(3),
    },
    {
      batchCode: 'B2610-14', productSlug: 'makhana', packSizeLabel: '200 g', millingDate: daysAgo(24),
      sourcingDistrict: 'Darbhanga', sourcingFpo: 'Darbhanga Makhana Producer Company',
      labName: 'Eastern Food Testing Laboratory (NABL)', nablCertNo: 'TC-9412',
      nablScopeUrl: 'https://nabl-india.org', reportNumber: 'EFTL/2026/10/0711',
      sampleDrawnOn: daysAgo(23), reportIssuedOn: daysAgo(21),
      results: [
        { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '13.8%', fssaiLimit: 'Max 11.5%', passed: false },
        { parameter: 'Sulphur dioxide', parameterHi: 'सल्फर डाइऑक्साइड', method: 'Monier-Williams', result: 'Not detected', fssaiLimit: 'Absent', passed: true },
        { parameter: 'Aflatoxin', parameterHi: 'एफ्लाटॉक्सिन', method: 'LC-MS/MS', result: '1.4 µg/kg', fssaiLimit: 'Max 15 µg/kg', passed: true },
      ],
      summaryEn: 'Moisture exceeded our 11.5% dry-storage target after post-monsoon transit. This batch was not sold.',
      summaryHi: 'मानसून के बाद नमी 11.5% के लक्ष्य से अधिक पाई गई। यह बैच नहीं बेचा गया।',
      status: 'HELD_BACK' as const,
      heldBackReason: 'Moisture measured 13.8% (target max 11.5% for crispness and shelf stability).',
      heldBackAction: 'Batch held back from retail shelves, re-dried at Darbhanga unit, and cleared only after re-testing under batch B2611-04.',
      harvestSeasonLabel: 'Post-monsoon 2026', collectedOn: daysAgo(29), checkedOn: daysAgo(27), packedOn: daysAgo(24), firstSoldOn: null,
    },
  ];
  for (const lr of labReports) {
    await prisma.labReport.upsert({ where: { batchCode: lr.batchCode }, create: lr, update: lr });
  }

  // Farmer stories (Section 2)
  const stories = [
    {
      slug: 'sunita-garhwa', farmerName: 'Sunita', farmerNameHi: 'सुनीता',
      villageOrBlock: 'Meral block', district: 'Garhwa', stateCode: 'JH',
      cropLabel: 'Desi chana and arhar', cropLabelHi: 'देसी चना और अरहर',
      fpoName: 'Garhwa Kisan Producer Company Ltd',
      quoteOriginal: 'पहले बिचौलिए तौल में भी काटते थे और पैसा महीनों बाद मिलता था। अब एफपीओ कांटे पर ही तौल पक्की पर्ची मिलती है।',
      quoteEn: 'Earlier, middlemen deducted from the weight and delayed payment for months. Now we get a printed weight slip at the FPO counter.',
      checkedFact: 'First lot of 14 quintal desi chana supplied in April 2026',
      checkedFactHi: 'अप्रैल 2026 में 14 क्विंटल देसी चना की पहली खेप दी',
      portraitUrl: '/images/farmer-sunita.jpg', consentSigned: true, isPublished: true, sortOrder: 1,
    },
    {
      slug: 'ramnath-bhagalpur', farmerName: 'Ramnath', farmerNameHi: 'रामनाथ',
      villageOrBlock: 'Jagdishpur block', district: 'Bhagalpur', stateCode: 'BR',
      cropLabel: 'Aromatic short-grain paddy', cropLabelHi: 'सुगंधित धान',
      fpoName: 'Bhagalpur Katarni Utpadak Producer Company',
      quoteOriginal: 'हमारा धान अलग लॉट में रखा जाता है और कूटने से पहले नमी जांची जाती है, इसलिए नाम और मेहनत दोनों बचे रहते हैं।',
      quoteEn: 'Our paddy is kept in separate lots and moisture-checked before milling, so both the grain identity and our effort stay intact.',
      checkedFact: 'Moisture checked at intake: 11.8% before milling',
      checkedFactHi: 'कूटने से पहले नमी की जांच: 11.8%',
      portraitUrl: '/images/farmer-ramnath.jpg', consentSigned: true, isPublished: true, sortOrder: 2,
    },
    {
      slug: 'kavita-darbhanga', farmerName: 'Kavita', farmerNameHi: 'कविता',
      villageOrBlock: 'Benipur block', district: 'Darbhanga', stateCode: 'BR',
      cropLabel: 'Makhana (5-suta graded)', cropLabelHi: 'मखाना (5-सुता ग्रेड)',
      fpoName: 'Darbhanga Makhana Producer Company',
      quoteOriginal: 'तालाब से लावा फोड़ने तक पूरा काम गांव की महिलाएं करती हैं। सही ग्रेड का दाम मिलने से मेहनत का मान बढ़ा है।',
      quoteEn: 'From pond harvest to popping, women in our village handle every step. Getting paid by exact suta grade respects our work.',
      checkedFact: '300 women growers in Darbhanga Makhana Producer Company',
      checkedFactHi: 'दरभंगा मखाना उत्पादक कंपनी में 300 महिला किसान',
      portraitUrl: '/images/farmer-kavita.jpg', consentSigned: true, isPublished: true, sortOrder: 3,
    },
    {
      slug: 'birsa-palamu', farmerName: 'Birsa', farmerNameHi: 'बिरसा',
      villageOrBlock: 'Chainpur block', district: 'Palamu', stateCode: 'JH',
      cropLabel: 'Swarna paddy and arhar', cropLabelHi: 'स्वर्णा धान और अरहर',
      fpoName: 'Palamu Agri Producer Company Ltd',
      quoteOriginal: 'असली तारीख पैकेट पर छपने से शहर के ग्राहक को भी पता चलता है कि अनाज कब कूटा गया।',
      quoteEn: 'Printing the milling date right on the pouch lets city households know when the grain was actually milled.',
      checkedFact: 'Supplied 22 quintal kharif paddy in November 2026',
      checkedFactHi: 'नवंबर 2026 में 22 क्विंटल खरीफ धान की आपूर्ति की',
      portraitUrl: '/images/farmer-birsa.jpg', consentSigned: true, isPublished: true, sortOrder: 4,
    },
  ];
  for (const s of stories) {
    await prisma.farmerStory.upsert({ where: { slug: s.slug }, create: s, update: s });
  }

  // Reviews (Section 3) — honest mix including 3-star review with named reply
  if ((await prisma.review.count()) === 0) {
    await prisma.review.createMany({
      data: [
        {
          customerName: 'Ananya', locality: 'Kadma', productSlug: 'sattu', rating: 5,
          body: 'Made sattu sherbet and litti filling on Sunday. The aroma when you open the pouch is noticeably stronger than supermarket packets.',
          verifiedOrder: true, source: 'WHATSAPP_ORDER', status: 'APPROVED', createdAt: daysAgo(12),
        },
        {
          customerName: 'Rakesh', locality: 'Sonari', productSlug: 'chana-dal', rating: 3,
          body: 'Dal cooks evenly and tastes good, though my 1 kg pouch took three extra days to arrive because Tuesday delivery was full.',
          verifiedOrder: true, source: 'WHATSAPP_ORDER', status: 'APPROVED',
          replyText: 'Thank you for flagging the delay, Rakesh. We added a second Sonari van on Fridays from this month so slots stay open.',
          replyBy: 'Priya Jha, Operations', repliedAt: daysAgo(8), createdAt: daysAgo(9),
        },
        {
          customerName: 'Meera', locality: 'Kadma', productSlug: 'besan', rating: 5,
          body: 'Bought the 500 g pack from the Kadma store counter. Used it for kadhi and pakoras — no bitter aftertaste.',
          verifiedOrder: true, source: 'STORE_QR', status: 'APPROVED', createdAt: daysAgo(6),
        },
      ],
    });
  }

  // ---- Spec v2: Settings, LGD Regions, Mandis, Parcels, Templates, Quality & Expansion ----
  await prisma.dashboardSettings.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      loyaltyWeights: DEFAULT_LOYALTY_WEIGHTS as unknown as Prisma.InputJsonValue,
      qualityPenalties: DEFAULT_QUALITY_PENALTIES as unknown as Prisma.InputJsonValue,
      expansionWeights: DEFAULT_EXPANSION_WEIGHTS as unknown as Prisma.InputJsonValue,
      localUnits: DEFAULT_LOCAL_LAND_UNITS as unknown as Prisma.InputJsonValue,
      whatsappCostPerMsgInr: 0.78,
      smsCostPerMsgInr: 0.22,
      autoApprovePriceAlert: false,
      dailyAiSpendCapInr: 500,
    },
    update: {},
  });

  // Regions (State -> District -> Block LGD hierarchy sample)
  const jhState = await prisma.region.upsert({
    where: { lgdCode: 'LGD-ST-20' },
    create: { level: 'STATE', name: 'Jharkhand', nameHi: 'झारखंड', lgdCode: 'LGD-ST-20', stateCode: 'JH', centroidLat: 23.61, centroidLng: 85.2799 },
    update: {},
  });
  const brState = await prisma.region.upsert({
    where: { lgdCode: 'LGD-ST-10' },
    create: { level: 'STATE', name: 'Bihar', nameHi: 'बिहार', lgdCode: 'LGD-ST-10', stateCode: 'BR', centroidLat: 25.0961, centroidLng: 85.3131 },
    update: {},
  });
  const districtSeeds = [
    { lgdCode: 'LGD-DT-346', name: 'Garhwa', nameHi: 'गढ़वा', stateCode: 'JH', parentId: jhState.id, lat: 24.1544, lng: 83.7995, block: 'Meral', blockLgd: 'LGD-BK-34601' },
    { lgdCode: 'LGD-DT-355', name: 'Palamu', nameHi: 'पलामू', stateCode: 'JH', parentId: jhState.id, lat: 24.0419, lng: 84.0708, block: 'Chainpur', blockLgd: 'LGD-BK-35501' },
    { lgdCode: 'LGD-DT-357', name: 'East Singhbhum', nameHi: 'पूर्वी सिंहभूम', stateCode: 'JH', parentId: jhState.id, lat: 22.8046, lng: 86.2029, block: 'Golmuri-cum-Jugsalai', blockLgd: 'LGD-BK-35701' },
    { lgdCode: 'LGD-DT-234', name: 'Rohtas', nameHi: 'रोहतास', stateCode: 'BR', parentId: brState.id, lat: 24.9462, lng: 84.0167, block: 'Chenari', blockLgd: 'LGD-BK-23401' },
    { lgdCode: 'LGD-DT-206', name: 'Bhagalpur', nameHi: 'भागलपुर', stateCode: 'BR', parentId: brState.id, lat: 25.2425, lng: 86.9842, block: 'Jagdishpur', blockLgd: 'LGD-BK-20601' },
    { lgdCode: 'LGD-DT-209', name: 'Darbhanga', nameHi: 'दरभंगा', stateCode: 'BR', parentId: brState.id, lat: 26.1542, lng: 85.8918, block: 'Benipur', blockLgd: 'LGD-BK-20901' },
  ];
  for (const d of districtSeeds) {
    const dist = await prisma.region.upsert({
      where: { lgdCode: d.lgdCode },
      create: { level: 'DISTRICT', name: d.name, nameHi: d.nameHi, lgdCode: d.lgdCode, stateCode: d.stateCode, parentId: d.parentId, centroidLat: d.lat, centroidLng: d.lng },
      update: {},
    });
    await prisma.region.upsert({
      where: { lgdCode: d.blockLgd },
      create: { level: 'BLOCK', name: d.block, lgdCode: d.blockLgd, stateCode: d.stateCode, parentId: dist.id, centroidLat: d.lat, centroidLng: d.lng },
      update: {},
    });
  }

  // Mandis & Collection points
  const mandiDefs = [
    { name: 'Garhwa Mandi', nameHi: 'गढ़वा मंडी', district: 'Garhwa', stateCode: 'JH', latitude: 24.162, longitude: 83.809, agmarknetName: 'Garhwa' },
    { name: 'Nagar Untari Mandi', nameHi: 'नगर उंटारी मंडी', district: 'Garhwa', stateCode: 'JH', latitude: 24.281, longitude: 83.504, agmarknetName: 'Nagar Untari' },
    { name: 'Daltonganj Mandi', nameHi: 'डाल्टनगंज मंडी', district: 'Palamu', stateCode: 'JH', latitude: 24.041, longitude: 84.072, agmarknetName: 'Daltonganj' },
    { name: 'Sasaram Mandi', nameHi: 'सासाराम मंडी', district: 'Rohtas', stateCode: 'BR', latitude: 24.953, longitude: 84.031, agmarknetName: 'Sasaram' },
    { name: 'Bhagalpur Mandi', nameHi: 'भागलपुर मंडी', district: 'Bhagalpur', stateCode: 'BR', latitude: 25.252, longitude: 86.991, agmarknetName: 'Bhagalpur' },
    { name: 'Darbhanga Mandi', nameHi: 'दरभंगा मंडी', district: 'Darbhanga', stateCode: 'BR', latitude: 26.161, longitude: 85.901, agmarknetName: 'Darbhanga' },
  ];
  const mandis: { id: string; latitude: number; longitude: number; name: string }[] = [];
  for (const m of mandiDefs) {
    const rec = await prisma.mandi.upsert({
      where: { name_district_stateCode: { name: m.name, district: m.district, stateCode: m.stateCode } },
      create: m,
      update: {},
    });
    mandis.push({ id: rec.id, latitude: Number(rec.latitude), longitude: Number(rec.longitude), name: rec.name });
  }

  if ((await prisma.collectionPoint.count()) === 0) {
    await prisma.collectionPoint.createMany({
      data: fpoRecords.slice(0, 5).map((f) => ({
        name: `${f.def.block} Collection Point (${f.def.short})`,
        fpoId: f.id,
        district: f.def.district,
        stateCode: f.def.state,
        latitude: f.def.lat,
        longitude: f.def.lng,
        isActive: true,
      })),
    });
  }

  // Link farmers -> 2 nearest mandis, default comms opt-in, locations, sample parcels & initial loyalty scores
  const allFarmersFull = await prisma.farmer.findMany({ where: { deletedAt: null }, include: { crops: true } });
  const segmentCycle = ['CHAMPION', 'RISING', 'AT_RISK', 'OCCASIONAL', 'NEW', 'DORMANT'] as const;
  for (let idx = 0; idx < allFarmersFull.length; idx++) {
    const fr = allFarmersFull[idx]!;
    await prisma.communicationPreference.upsert({
      where: { farmerId: fr.id },
      create: { farmerId: fr.id, whatsappOptIn: fr.whatsappAvailable, smsOptIn: true, voiceOptIn: false, language: fr.preferredLanguage },
      update: {},
    });
    if (fr.latitude != null && fr.longitude != null) {
      const fLat = Number(fr.latitude);
      const fLng = Number(fr.longitude);
      const nearest = mandis
        .map((m) => ({ mandiId: m.id, dist: haversineKm(fLat, fLng, m.latitude, m.longitude) }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2);
      for (let r = 0; r < nearest.length; r++) {
        await prisma.farmerMandi.upsert({
          where: { farmerId_mandiId: { farmerId: fr.id, mandiId: nearest[r]!.mandiId } },
          create: { farmerId: fr.id, mandiId: nearest[r]!.mandiId, distanceKm: Math.round(nearest[r]!.dist * 100) / 100, rank: r + 1 },
          update: {},
        });
      }
      if (idx < 8 && (await prisma.farmParcel.count({ where: { farmerId: fr.id } })) === 0) {
        const dLat = 0.0008 + (idx % 3) * 0.0003;
        const dLng = 0.0009 + (idx % 2) * 0.0003;
        const verts = [
          [Number((fLat - dLat).toFixed(6)), Number((fLng - dLng).toFixed(6))],
          [Number((fLat - dLat).toFixed(6)), Number((fLng + dLng).toFixed(6))],
          [Number((fLat + dLat).toFixed(6)), Number((fLng + dLng).toFixed(6))],
          [Number((fLat + dLat).toFixed(6)), Number((fLng - dLng).toFixed(6))],
        ];
        await prisma.farmParcel.create({
          data: {
            farmerId: fr.id,
            name: `${fr.village} Main Plot`,
            tenure: 'OWNED',
            cropNames: fr.crops.map((c) => c.cropName),
            method: idx % 2 === 0 ? 'WALKED' : 'DRAWN',
            accuracyMeters: idx % 2 === 0 ? 4.5 : null,
            vertices: verts as Prisma.InputJsonValue,
            centroidLat: fLat,
            centroidLng: fLng,
            areaAcres: Number(fr.totalLandAcres),
            areaHectares: Math.round((Number(fr.totalLandAcres) / 2.47105) * 100) / 100,
            localUnits: Math.round((Number(fr.totalLandAcres) / 0.625) * 100) / 100,
            localUnitName: 'Bigha',
            capturedById: adminId,
          },
        });
      }
    }
    const seg = segmentCycle[idx % segmentCycle.length]!;
    const scoreVal = seg === 'CHAMPION' ? 88 : seg === 'RISING' ? 76 : seg === 'AT_RISK' ? 54 : seg === 'OCCASIONAL' ? 48 : seg === 'NEW' ? 65 : 29;
    await prisma.farmer.update({
      where: { id: fr.id },
      data: {
        loyaltySegment: seg,
        loyaltyScore: scoreVal,
        supportNeed: Number(fr.totalLandAcres) < 2 ? 'HIGH' : 'MEDIUM',
      },
    });
  }

  // Approved Hindi Meta + DLT price-update template (no newlines inside variables)
  await prisma.messageTemplate.upsert({
    where: { name: 'market_price_update_hi' },
    create: {
      name: 'market_price_update_hi',
      channel: 'WHATSAPP',
      language: 'HINDI',
      providerTemplateId: 'meta_agahani_price_update_v1',
      dltTemplateId: '1707169845123456789',
      body: 'नमस्ते {{1}} जी, आज के मंडी भाव ({{2}}):\n{{3}}\n{{4}}\nAgahani खरीद भाव: {{5}}, {{6}} संग्रह केंद्र पर।\nबेचना हो तो 1 भेजें। संदेश बंद करने के लिए STOP भेजें।',
      variables: ['farmerName', 'mandiNames', 'cropLine1', 'cropLine2', 'offerLine', 'collectionPoint'],
      isActive: true,
    },
    update: {},
  });

  // Lab Register & FSSAI Quality Limits
  const lab1 = await prisma.lab.upsert({
    where: { nablCertNo: 'TC-7842' },
    create: { name: 'SGS India Pvt Ltd, Kolkata', city: 'Kolkata', nablCertNo: 'TC-7842', scopeSummary: 'Chemical & Microbiological Food Testing', validUntil: daysAgo(-365), verifiedById: adminId },
    update: {},
  });
  await prisma.lab.upsert({
    where: { nablCertNo: 'TC-6194' },
    create: { name: 'TÜV Rheinland India, Bhubaneswar', city: 'Bhubaneswar', nablCertNo: 'TC-6194', scopeSummary: 'Aflatoxin, Pesticide Residue & Grain Quality', validUntil: daysAgo(-400), verifiedById: adminId },
    update: {},
  });

  const limitSeeds = [
    { productSlug: 'chana-dal', parameter: 'Aflatoxin B1', maxLimit: 10, unit: 'µg/kg', severity: 'CRITICAL' as const, source: 'FSSAI Contaminants Reg 2011' },
    { productSlug: 'chana-dal', parameter: 'Khesari dal adulteration', maxLimit: 0, unit: '%', severity: 'CRITICAL' as const, source: 'FSSAI Food Products Standards' },
    { productSlug: 'chana-dal', parameter: 'Moisture', maxLimit: 12, unit: '%', severity: 'MAJOR' as const, source: 'FSSAI Food Grains' },
    { productSlug: 'katarni-rice', parameter: 'Moisture', maxLimit: 14, unit: '%', severity: 'MAJOR' as const, source: 'FSSAI Food Grains' },
    { productSlug: 'everyday-rice', parameter: 'Aflatoxin Total', maxLimit: 15, unit: 'µg/kg', severity: 'CRITICAL' as const, source: 'FSSAI Contaminants Reg 2011' },
    { productSlug: 'makhana', parameter: 'Moisture', maxLimit: 6, unit: '%', severity: 'MAJOR' as const, source: 'Agahani Grading Standard' },
  ];
  for (const ql of limitSeeds) {
    await prisma.qualityLimit.upsert({
      where: { productSlug_parameter: { productSlug: ql.productSlug, parameter: ql.parameter } },
      create: ql,
      update: {},
    });
  }

  // Seed FPO quality bands across all 5 bands so FPO list & Quality tabs render realistically
  const bandSeeds = [
    { band: 'TRUSTED' as const, score: 94 },
    { band: 'GOOD' as const, score: 78 },
    { band: 'WATCH' as const, score: 62 },
    { band: 'HIGH_RISK' as const, score: 42 },
    { band: 'INSUFFICIENT_DATA' as const, score: 85 },
  ];
  for (let i = 0; i < fpoRecords.length; i++) {
    const fRec = fpoRecords[i]!;
    const b = bandSeeds[i % bandSeeds.length]!;
    await prisma.fpo.update({
      where: { id: fRec.id },
      data: { qualityBand: b.band, qualityScore: b.score, documentUnderReview: b.band === 'WATCH' },
    });
    if ((await prisma.fpoQualityScore.count({ where: { fpoId: fRec.id } })) === 0) {
      await prisma.fpoQualityScore.create({
        data: {
          fpoId: fRec.id,
          score: b.score,
          band: b.band,
          parts: { testedLots: b.band === 'INSUFFICIENT_DATA' ? 1 : 6, criticalFailures: b.band === 'HIGH_RISK' ? 2 : 0 },
          note: b.band === 'HIGH_RISK' ? 'Admin confirmed hold pending second-lab aflatoxin retest' : 'Routine seasonal lab rollup',
          confirmedById: adminId,
        },
      });
    }
  }
  if ((await prisma.labDocument.count()) === 0 && fpoRecords[0]) {
    await prisma.labDocument.create({
      data: {
        fpoId: fpoRecords[0].id,
        lotCode: 'LOT-2611-0001',
        batchCode: 'B2611-01',
        productSlug: 'chana-dal',
        labId: lab1.id,
        reportNumber: 'SGS-KOL-2026-8821',
        sampleReceivedOn: daysAgo(6),
        reportIssuedOn: daysAgo(4),
        customerNameOnReport: fpoRecords[0].def.name,
        sampleDescription: 'Desi Chana Raw Lot 15 Qtls',
        fileName: 'sgs-chana-lot-01.pdf',
        fileHash: 'demo-hash-chana-lot-01',
        extractedJson: { labName: lab1.name, nablCertNo: 'TC-7842', ulr: 'TC784226000008821F' },
        aiConfidence: 0.96,
        reviewStatus: 'CONFIRMED',
        confirmedById: adminId,
        confirmedAt: daysAgo(4),
        results: {
          create: [
            { parameter: 'Aflatoxin B1', method: 'LC-MS/MS', value: 1.8, unit: 'ppb', normalisedValue: 1.8, limitValue: 10, limitUnit: 'µg/kg', passed: true, confidence: 0.98 },
            { parameter: 'Moisture', method: 'AOAC 925.10', value: 10.6, unit: '%', normalisedValue: 10.6, limitValue: 12, limitUnit: '%', passed: true, confidence: 0.99 },
          ],
        },
      },
    });
  }

  // Where Next Area Indicators (Sell pincodes & Source blocks)
  const indicatorRows = [
    // SELL mode: Jamshedpur & Ranchi localities
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'agahaniDemand', value: 48, unit: 'leads', source: 'Agahani Leads + Store Counter', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'householdsDensity', value: 14200, unit: 'households/km2', source: 'Census Ward Estimates', year: 2011 },
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'economicLevel', value: 78, unit: 'viirs_index', source: 'VIIRS Nightlight + Local Rents', year: 2025 },
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'modernGrocery', value: 12, unit: 'stores', source: 'Field Retail Audit', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'deliveryCost', value: 95, unit: 'proximity_score', source: 'Routes from Kadma Hub', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831005', areaName: 'Kadma (831005)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'quickCommerce', value: 40, unit: 'gap_score', source: 'Manual Market Check', year: 2026 },

    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'agahaniDemand', value: 36, unit: 'leads', source: 'Agahani Waitlist + Orders', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'householdsDensity', value: 12900, unit: 'households/km2', source: 'Census Ward Estimates', year: 2011 },
    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'economicLevel', value: 74, unit: 'viirs_index', source: 'VIIRS Nightlight + Local Rents', year: 2025 },
    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'modernGrocery', value: 9, unit: 'stores', source: 'Field Retail Audit', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'deliveryCost', value: 88, unit: 'proximity_score', source: 'Routes from Kadma Hub', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831011', areaName: 'Sonari (831011)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'quickCommerce', value: 65, unit: 'gap_score', source: 'Manual Market Check', year: 2026 },

    { areaType: 'PINCODE', areaCode: '831004', areaName: 'Telco Colony (831004)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'agahaniDemand', value: 29, unit: 'leads', source: 'Agahani Waitlist', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831004', areaName: 'Telco Colony (831004)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'householdsDensity', value: 11800, unit: 'households/km2', source: 'Census Ward Estimates', year: 2011 },
    { areaType: 'PINCODE', areaCode: '831004', areaName: 'Telco Colony (831004)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'economicLevel', value: 82, unit: 'viirs_index', source: 'VIIRS Nightlight + Local Rents', year: 2025 },
    { areaType: 'PINCODE', areaCode: '831004', areaName: 'Telco Colony (831004)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'deliveryCost', value: 68, unit: 'proximity_score', source: 'Routes from Kadma Hub', year: 2026 },
    { areaType: 'PINCODE', areaCode: '831004', areaName: 'Telco Colony (831004)', district: 'East Singhbhum', stateCode: 'JH', indicator: 'quickCommerce', value: 75, unit: 'gap_score', source: 'Manual Market Check', year: 2026 },

    // SOURCE mode: Blocks in JH & BR
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'cropProduction', value: 18500, unit: 'tonnes', source: 'DES Crop Statistics', year: 2025 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'matchingFpos', value: 4, unit: 'fpos', source: 'SFAC + Agahani Register', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'priceRoom', value: 420, unit: 'INR/qtl spread', source: 'Agmarknet vs Agahani Offer', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'distanceToMill', value: 86, unit: 'proximity_score', source: 'Routes to Medininagar Mill', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'existingNetwork', value: 90, unit: 'network_score', source: 'Agahani Internal Network', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-34601', areaName: 'Meral (Garhwa)', district: 'Garhwa', stateCode: 'JH', indicator: 'giRegionMatch', value: 40, unit: 'gi_score', source: 'GI Registry', year: 2026 },

    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'cropProduction', value: 14200, unit: 'tonnes', source: 'DES Crop Statistics', year: 2025 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'matchingFpos', value: 5, unit: 'fpos', source: 'NABARD + Agahani Register', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'priceRoom', value: 560, unit: 'INR/qtl spread', source: 'Agmarknet vs Agahani Offer', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'distanceToMill', value: 54, unit: 'proximity_score', source: 'Routes to Medininagar Mill', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'existingNetwork', value: 84, unit: 'network_score', source: 'Agahani Internal Network', year: 2026 },
    { areaType: 'BLOCK', areaCode: 'LGD-BK-20601', areaName: 'Jagdishpur (Bhagalpur)', district: 'Bhagalpur', stateCode: 'BR', indicator: 'giRegionMatch', value: 100, unit: 'gi_score', source: 'Katarni GI Registry', year: 2026 },
  ];
  for (const ind of indicatorRows) {
    await prisma.areaIndicator.upsert({
      where: { areaType_areaCode_indicator: { areaType: ind.areaType, areaCode: ind.areaCode, indicator: ind.indicator } },
      create: ind,
      update: {},
    });
  }
  console.log('✔ Spec v2 Geography, Mandis, Parcels, Quality & Where-Next seed complete');
}

async function main() {
  const admin = await seedAdmin();
  if ((process.env.SEED_DEMO_DATA ?? 'false') === 'true') await seedDemo(admin.id);
  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
