// Job domains and how they relate. Used by the matching score so a wrong domain cannot be
// compensated by generic skills, while adjacent domains are still evaluated on transferable skills.
export type Domain = 'accounting' | 'sales' | 'customer_service' | 'hr' | 'teaching' | 'nursing' | 'logistics' | 'design' | 'data' | 'software' | 'marketing' | 'admin' | 'trades' | 'hospitality' | 'retail';

// Skills that define a domain. A skill here is a CORE skill for that domain.
export const DOMAIN_SKILLS: Record<Domain, string[]> = {
  accounting: ['Accounting', 'Financial Reporting', 'ERP', 'Taxation', 'Auditing', 'Budgeting'],
  sales: ['Sales', 'Field Sales', 'Direct Sales', 'Telesales', 'Negotiation', 'Telemarketing'],
  customer_service: ['Customer Support', 'Call Center', 'CRM', 'Payment Collection'],
  hr: ['Recruitment', 'Interviewing', 'HR Policies', 'Human Resources'],
  teaching: ['Teaching', 'English', 'Arabic'],
  nursing: ['Nursing', 'First Aid', 'Patient Care'],
  logistics: ['Logistics', 'Shipping', 'Inventory Management', 'Purchasing'],
  design: ['Photoshop', 'Figma', 'Canva', 'Photography', 'Video Editing', 'Copywriting'],
  data: ['SQL', 'Statistics', 'Data Analysis', 'Power BI', 'Analytics', 'Machine Learning'],
  software: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 'Git', 'SQL', 'Docker', 'AWS', 'Kubernetes', 'Testing'],
  marketing: ['Marketing', 'Digital Marketing', 'Content Marketing', 'SEO', 'Google Ads', 'Social Media', 'Product Marketing', 'Content Writing'],
  admin: ['Administration', 'Reception', 'Coordination', 'Planning', 'Data Entry'],
  trades: ['Maintenance', 'Electrical Work', 'Plumbing', 'Carpentry', 'HVAC', 'Welding'],
  hospitality: ['Hospitality', 'Cashier'],
  retail: ['Retail Sales', 'Cashier', 'Store Management'],
};

// Generic skills: real skills, but they say little about whether someone can do a specific job.
export const GENERIC_SKILLS = ['Communication', 'Excel', 'Teamwork', 'Leadership', 'Problem Solving', 'Time Management', 'Word', 'PowerPoint', 'English', 'Arabic'];

// Domain pairs that share transferable work. Anything not listed and not equal is treated as different.
export const ADJACENT: [Domain, Domain][] = [
  ['sales', 'customer_service'], ['sales', 'retail'], ['customer_service', 'retail'],
  ['accounting', 'admin'], ['hr', 'admin'], ['logistics', 'admin'], ['logistics', 'retail'],
  ['data', 'software'], ['data', 'accounting'], ['marketing', 'design'], ['marketing', 'sales'],
  ['design', 'software'], ['hospitality', 'retail'], ['hospitality', 'customer_service'], ['teaching', 'hr'],
];

export function isAdjacent(a: Domain, b: Domain): boolean {
  return ADJACENT.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

// Domain compatibility weights. These are not score caps: they say how much of a job's
// requirements can possibly be met when the field itself differs, which is a fact about the work.
export const DOMAIN_WEIGHT = { same: 1, adjacent: 0.6, different: 0.25, unknown: 0.5 };
