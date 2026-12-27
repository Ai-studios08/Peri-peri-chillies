import React from 'react';
import { FaqsManager } from '@/components/admin/FaqsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listFaqs } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminFaqsPage() {
  const session = await requireAdminPageSession('/admin/faqs', 'faq:manage');
  if (!session) {
    return null;
  }

  const items = await listFaqs();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Support Content
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          FAQs Manager
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage questions and answers displayed on the Find Us & Contact page.
        </p>
      </header>

      <FaqsManager initialItems={items} />
    </div>
  );
}
