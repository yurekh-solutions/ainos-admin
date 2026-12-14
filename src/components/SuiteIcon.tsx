'use client';

import {
  Target, Warehouse, UserCheck, LifeBuoy, Layers, Landmark, Receipt, Radio,
  ShoppingBag, ReceiptText, Wrench, Truck, type LucideProps,
} from 'lucide-react';

/**
 * Suite icons keyed by vertical key, matching the customer app's own choices in
 * ainos/src/components/layout/navigation.ts so the same suite always carries the
 * same shape in both products.
 */
const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  crm: Target,
  supply: Warehouse,
  people: UserCheck,
  support: LifeBuoy,
  workspace: Layers,
  finance: Landmark,
  billing: Receipt,
  marketing: Radio,
  ecommerce: ShoppingBag,
  pos: ReceiptText,
  manufacturing: Wrench,
  operations: Truck,
};

export default function SuiteIcon({ suiteKey, className }: { suiteKey: string; className?: string }) {
  const Icon = ICONS[suiteKey] ?? Layers;
  return <Icon className={className} />;
}
