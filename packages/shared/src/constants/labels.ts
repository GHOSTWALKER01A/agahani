/** Human-readable labels for enum values. Anything not overridden is sentence-cased automatically. */
const OVERRIDES: Record<string, string> = {
  // roles
  SUPER_ADMIN: 'Super admin',
  FIELD_OFFICER: 'Field officer',
  // social categories & schemes
  OBC: 'OBC',
  SC: 'SC',
  ST: 'ST',
  EWS: 'EWS',
  PM_KISAN: 'PM-KISAN',
  PMFBY: 'PMFBY (crop insurance)',
  KCC: 'Kisan Credit Card',
  SOIL_HEALTH_CARD: 'Soil Health Card',
  PM_KUSUM: 'PM-KUSUM (solar pump)',
  PMKSY: 'PMKSY (irrigation)',
  E_NAM: 'e-NAM',
  PKVY: 'PKVY (organic)',
  RKVY: 'RKVY',
  STATE_INPUT_SUBSIDY: 'State input subsidy',
  // FPO
  CSS_10K_FPO: 'Central scheme: 10,000 FPOs',
  NABARD: 'NABARD',
  SFAC: 'SFAC',
  NCDC: 'NCDC',
  NGO_CSR: 'NGO / CSR',
  MOU_SIGNED: 'MoU signed',
  // income bands
  UPTO_50K: 'Up to ₹50,000',
  FROM_50K_TO_1L: '₹50,000 – ₹1 lakh',
  FROM_1L_TO_2_5L: '₹1 – 2.5 lakh',
  FROM_2_5L_TO_5L: '₹2.5 – 5 lakh',
  ABOVE_5L: 'Above ₹5 lakh',
  // misc
  HO: 'Ho',
  KVK_EVENT: 'KVK event',
  SEMI_MEDIUM: 'Semi-medium',
  TENANT_LANDLESS: 'Tenant (landless)',
  IN_KIND: 'In-kind',
  OTP_VERIFIED: 'OTP verified',
  SMS: 'SMS',
  WEB: 'Website',
  KG: 'kg',
  QUINTAL: 'quintal',
  TONNE: 'tonne',
  PACKET: 'packet',
  BAG: 'bag',
  KATARNI_RICE: 'Katarni rice (GI)',
  MITHILA_MAKHANA: 'Mithila makhana (GI)',
  NONE: 'None',
  AGMARKNET: 'Agmarknet',
  ENAM: 'e-NAM',
  FPO_QUOTE: 'FPO quote',
  FPO: 'FPO',
  INWARD_FARMER: 'Inward from farmer',
  INWARD_FPO: 'Inward from FPO',
  INWARD_OTHER: 'Inward (other)',
  PROCESSING_OUTPUT: 'Milling / processing output',
  PROCESSING_CONSUMED: 'Sent to milling',
  ADJUSTMENT_IN: 'Adjustment (+)',
  ADJUSTMENT_OUT: 'Adjustment (−)',
  RETURN_IN: 'Customer return',
  CROP_PROTECTION: 'Crop protection',
  CROP_PROTECTION_SUPPLY: 'Crop protection supply',
};

export function humanize(value: string | null | undefined): string {
  if (!value) return '—';
  if (OVERRIDES[value]) return OVERRIDES[value];
  const words = value.toLowerCase().split('_');
  return words.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
}

/** Turns an enum tuple into select options. */
export function toOptions<T extends readonly string[]>(
  values: T,
): { value: T[number]; label: string }[] {
  return values.map((value) => ({ value, label: humanize(value) }));
}
