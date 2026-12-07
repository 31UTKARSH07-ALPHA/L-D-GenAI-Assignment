/**
 * Company policies are kept separate from prompt logic so they are easy to update.
 * The model may ONLY rely on these statements.
 */
export const COMPANY_POLICIES = [
  'Returns are accepted within seven days of delivery.',
  'Refunds take five to seven business days after approval.',
  'Damaged products are eligible for replacement after verification.',
  'Orders may be cancelled only before shipment.',
];

export const TONE_GUIDES = {
  professional: 'Formal, courteous and concise. Use clear, businesslike language.',
  friendly: 'Warm, approachable and conversational while remaining respectful and clear.',
  apologetic: 'Open with a sincere apology, acknowledge the inconvenience with empathy, then explain the policy clearly.',
};

export const ALLOWED_TONES = Object.keys(TONE_GUIDES);
