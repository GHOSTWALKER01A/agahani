import {
  ASSISTANCE_NATURES, ASSISTANCE_STATUSES, ASSISTANCE_TYPES, CONSENT_METHODS, EDUCATION_LEVELS, FARMER_STATUSES,
  FARMING_PRACTICES, FPO_LEGAL_FORMS, FPO_PROMOTION_SCHEMES, GENDERS, GI_INDICATIONS, GOVT_SCHEMES, INCOME_BANDS,
  INDIAN_STATES, IRRIGATION_SOURCES, LANDHOLDING_CLASSES, LAND_OWNERSHIP, LANGUAGES, ONBOARDING_SOURCES,
  PARTNERSHIP_STATUSES, PAYMENT_MODES, PRICE_SOURCES, PRIORITIES, REPAYMENT_STATUSES, REQUEST_CATEGORIES,
  REQUEST_CHANNELS, REQUEST_KINDS, RESOURCE_STAGES, ROLES, SEASONS, SOCIAL_CATEGORIES, SOIL_TYPES, STOCK_MOVEMENT_TYPES,
  STORE_STATUSES, STORE_TYPES, UNITS, toOptions,
} from '@agahani/shared';

export const STATE_OPTIONS = [...INDIAN_STATES].sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ value: s.code, label: s.name }));

export const OPT = {
  gender: toOptions(GENDERS),
  social: toOptions(SOCIAL_CATEGORIES),
  education: toOptions(EDUCATION_LEVELS),
  language: toOptions(LANGUAGES),
  landholding: toOptions(LANDHOLDING_CLASSES),
  ownership: toOptions(LAND_OWNERSHIP),
  soil: toOptions(SOIL_TYPES),
  irrigation: toOptions(IRRIGATION_SOURCES),
  practice: toOptions(FARMING_PRACTICES),
  season: toOptions(SEASONS),
  scheme: toOptions(GOVT_SCHEMES),
  income: toOptions(INCOME_BANDS),
  farmerStatus: toOptions(FARMER_STATUSES),
  onboarding: toOptions(ONBOARDING_SOURCES),
  consent: toOptions(CONSENT_METHODS),
  legalForm: toOptions(FPO_LEGAL_FORMS),
  promotion: toOptions(FPO_PROMOTION_SCHEMES),
  partnership: toOptions(PARTNERSHIP_STATUSES),
  storeType: toOptions(STORE_TYPES),
  storeStatus: toOptions(STORE_STATUSES),
  requestKind: toOptions(REQUEST_KINDS),
  requestCategory: toOptions(REQUEST_CATEGORIES),
  priority: toOptions(PRIORITIES),
  channel: toOptions(REQUEST_CHANNELS),
  assistanceNature: toOptions(ASSISTANCE_NATURES),
  assistanceType: toOptions(ASSISTANCE_TYPES),
  assistanceStatus: toOptions(ASSISTANCE_STATUSES),
  repayment: toOptions(REPAYMENT_STATUSES),
  paymentMode: toOptions(PAYMENT_MODES),
  unit: toOptions(UNITS),
  stage: toOptions(RESOURCE_STAGES),
  gi: toOptions(GI_INDICATIONS),
  movement: toOptions(STOCK_MOVEMENT_TYPES),
  priceSource: toOptions(PRICE_SOURCES),
  role: toOptions(ROLES),
};

export const COMMON_CROPS = ['Paddy', 'Katarni paddy', 'Chana', 'Arhar', 'Makhana', 'Wheat', 'Masoor', 'Moong', 'Urad', 'Maize', 'Mustard', 'Potato', 'Onion', 'Vegetables'];
export const COMMON_COMMODITIES = ['Paddy', 'Katarni paddy', 'Chana', 'Arhar', 'Makhana', 'Wheat', 'Masoor', 'Moong', 'Maize', 'Mustard', 'Jau (barley)'];
